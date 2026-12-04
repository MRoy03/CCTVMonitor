import { apiClient } from "@/lib/api/client";
import type { ActivityEvent, Camera, DetectionEvent, Location, VideoSession } from "./types";

export const sourcesApi = {
  listLocations: () => apiClient.get<Location[]>("/locations"),
  createLocation: (name: string) => apiClient.post<Location>("/locations", { name }),

  listCameras: () => apiClient.get<Camera[]>("/cameras"),
  getCamera: (cameraId: string) => apiClient.get<Camera>(`/cameras/${cameraId}`),
  createCamera: (payload: {
    location_id: string;
    name: string;
    source_type: Camera["source_type"];
    stream_url?: string;
  }) => apiClient.post<Camera>("/cameras", payload),

  deleteCamera: (cameraId: string) => apiClient.delete<void>(`/cameras/${cameraId}`),

  listVideoSessions: (cameraId: string) =>
    apiClient.get<VideoSession[]>(`/cameras/${cameraId}/video-sessions`),

  uploadVideo: (cameraId: string, file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return apiClient.upload<VideoSession>(`/cameras/${cameraId}/video-sessions`, formData);
  },

  /**
   * Large-file path: bypasses our BFF proxy (Vercel hard-caps serverless
   * function request bodies at 4.5MB, independent of backend capacity) by
   * having the browser PUT the file straight to storage, then confirming.
   */
  uploadVideoDirect: async (
    cameraId: string,
    file: File,
    onProgress?: (fraction: number) => void,
  ) => {
    const { session_id, upload_url } = await apiClient.post<{
      session_id: string;
      upload_url: string;
    }>(`/cameras/${cameraId}/video-sessions/presigned`, {
      filename: file.name,
      content_type: file.type || "video/mp4",
    });

    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("PUT", upload_url);
      xhr.setRequestHeader("Content-Type", file.type || "video/mp4");
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress?.(event.loaded / event.total);
      };
      xhr.onload = () =>
        xhr.status >= 200 && xhr.status < 300
          ? resolve()
          : reject(new Error(`Upload failed (${xhr.status})`));
      xhr.onerror = () => reject(new Error("Upload failed — network error"));
      xhr.send(file);
    });

    return apiClient.post<VideoSession>(`/video-sessions/${session_id}/complete-upload`);
  },

  getVideoSession: (sessionId: string) =>
    apiClient.get<VideoSession>(`/video-sessions/${sessionId}`),

  getVideoUrl: (sessionId: string) =>
    apiClient.get<{ url: string }>(`/video-sessions/${sessionId}/video-url`),

  listDetections: (sessionId: string) =>
    apiClient.get<DetectionEvent[]>(`/video-sessions/${sessionId}/detections`),

  listCameraDetections: (cameraId: string, limit = 50) =>
    apiClient.get<DetectionEvent[]>(`/cameras/${cameraId}/detections?limit=${limit}`),

  listActivityEvents: (cameraId: string, limit = 50) =>
    apiClient.get<ActivityEvent[]>(`/cameras/${cameraId}/activity-events?limit=${limit}`),

  postFrame: (cameraId: string, blob: Blob) => {
    const formData = new FormData();
    formData.append("file", blob, "frame.jpg");
    return apiClient.upload<{ ok: boolean }>(`/cameras/${cameraId}/frames`, formData);
  },
};
