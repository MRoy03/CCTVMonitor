import { useQuery } from "@tanstack/react-query";

import { systemApi } from "./api";

export const useOciRetryStatus = () =>
  useQuery({
    queryKey: ["system", "oci-retry-status"],
    queryFn: systemApi.ociRetryStatus,
    refetchInterval: (query) => (query.state.data?.state === "succeeded" ? false : 60_000),
  });
