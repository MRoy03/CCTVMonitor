export interface OciRetryStatus {
  state: "not_running" | "waiting" | "provisioning" | "succeeded" | "error" | "unknown";
  attempt?: number;
  availability_domain?: string;
  instance_id?: string;
  public_ip?: string | null;
  message?: string;
  last_checked?: string;
}
