import { apiClient } from "@/lib/api/client";
import type { OciRetryStatus } from "./types";

export const systemApi = {
  ociRetryStatus: () => apiClient.get<OciRetryStatus>("/system/oci-retry-status"),
};
