"use client";

import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useFeedbackStats } from "@/features/feedback/hooks";
import { useCameras } from "@/features/sources/hooks";
import { SOURCE_TYPE_LABELS, type Camera } from "@/features/sources/types";

export default function FeedbackPage() {
  const { data: cameras, isLoading } = useCameras();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Feedback</h1>
        <p className="text-sm text-muted-foreground">
          How accurate detections have been per source, based on what you&apos;ve marked correct,
          incorrect, or missed.
        </p>
      </div>

      {isLoading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      )}

      {!isLoading && cameras?.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            No sources yet — add one to start collecting feedback.
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cameras?.map((camera) => <CameraFeedbackCard key={camera.id} camera={camera} />)}
      </div>
    </div>
  );
}

function CameraFeedbackCard({ camera }: { camera: Camera }) {
  const { data: stats } = useFeedbackStats(camera.id);

  return (
    <Link href={`/sources/${camera.id}`}>
      <Card className="h-full transition-colors hover:bg-muted/50">
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base">{camera.name}</CardTitle>
            {stats && stats.accuracy !== null && (
              <Badge variant={stats.accuracy >= 0.8 ? "default" : "secondary"}>
                {Math.round(stats.accuracy * 100)}% accurate
              </Badge>
            )}
          </div>
          <CardDescription>{SOURCE_TYPE_LABELS[camera.source_type]}</CardDescription>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          {!stats || stats.total === 0 ? (
            <p>No feedback submitted yet.</p>
          ) : (
            <p>
              {stats.correct} correct, {stats.incorrect} incorrect, {stats.missed_event} missed
              {stats.ignored > 0 ? `, ${stats.ignored} ignored` : ""} ({stats.total} total)
            </p>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}
