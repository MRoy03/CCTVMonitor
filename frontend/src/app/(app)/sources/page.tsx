"use client";

import Link from "next/link";
import { MonitorUp, Plus, Trash2, Upload, Video } from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useCameras, useDeleteCamera } from "@/features/sources/hooks";
import { SOURCE_TYPE_LABELS, type Camera, type SourceType } from "@/features/sources/types";

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  ONLINE: "default",
  PROCESSING: "secondary",
  OFFLINE: "destructive",
  UNKNOWN: "outline",
};

const SECTION_ORDER: { type: SourceType; icon: typeof Video }[] = [
  { type: "RTSP", icon: Video },
  { type: "SCREEN_CAPTURE", icon: MonitorUp },
  { type: "UPLOAD", icon: Upload },
];

export default function SourcesPage() {
  const { data: cameras, isLoading } = useCameras();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-2xl font-semibold">Sources</h1>
        <Button asChild className="w-full sm:w-auto">
          <Link href="/sources/new">
            <Plus className="mr-2 h-4 w-4" /> Add source
          </Link>
        </Button>
      </div>

      {isLoading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      )}

      {!isLoading && cameras?.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center text-muted-foreground">
            <Video className="h-8 w-8" />
            <p>No sources yet — add a live camera, screen share, or recording to get started.</p>
            <Button asChild>
              <Link href="/sources/new">Add a source</Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {!isLoading &&
        cameras &&
        cameras.length > 0 &&
        SECTION_ORDER.map(({ type, icon: Icon }) => {
          const group = cameras.filter((c) => c.source_type === type);
          if (group.length === 0) return null;

          return (
            <section key={type} className="space-y-3">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
                <Icon className="h-4 w-4" />
                {SOURCE_TYPE_LABELS[type]}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {group.map((camera) => (
                  <CameraCard key={camera.id} camera={camera} />
                ))}
              </div>
            </section>
          );
        })}
    </div>
  );
}

function CameraCard({ camera }: { camera: Camera }) {
  const deleteCamera = useDeleteCamera();

  function handleDelete(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm(`Delete "${camera.name}"? This removes all its detections, zones, and rules.`)) {
      return;
    }
    deleteCamera.mutate(camera.id, {
      onSuccess: () => toast.success("Source deleted"),
      onError: (error) => toast.error(error instanceof Error ? error.message : "Delete failed"),
    });
  }

  return (
    <Link href={`/sources/${camera.id}`}>
      <Card className="h-full transition-colors hover:bg-muted/50">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base">{camera.name}</CardTitle>
            <div className="flex items-center gap-1">
              <Badge variant={STATUS_VARIANT[camera.status]}>{camera.status}</Badge>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-muted-foreground hover:text-destructive"
                disabled={deleteCamera.isPending}
                onClick={handleDelete}
                aria-label={`Delete ${camera.name}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
          <CardDescription>{SOURCE_TYPE_LABELS[camera.source_type]}</CardDescription>
        </CardHeader>
      </Card>
    </Link>
  );
}
