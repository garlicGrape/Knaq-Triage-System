export type AlertSeverity = 'critical' | 'warning' | 'info';
export type AlertStatus = 'new' | 'acknowledged' | 'resolved' | 'dismissed';
export type ResolutionType =
  | 'fixed'
  | 'false_alarm'
  | 'known_issue'
  | 'deferred'
  | 'cannot_reproduce';

export interface TimelineEntry {
  id: number;
  alert_id: number;
  timestamp: number;
  action: string;
  user_id: string | null;
  user_name: string | null;
  details: string | null;
  note: string | null;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  company: string;
}

export interface DeviceInfo {
  name: string | null;
  location: string | null;
  type: string | null;
}

export interface Alert {
  id: number;
  device_id: string;
  company: string;
  alert_type: string;
  severity: AlertSeverity;
  threshold: number | null;
  reading_value: number | null;
  reading_name: string | null;
  triggered_at: number;
  status: AlertStatus;
  assigned_to: string | null;
  acknowledged_at: number | null;
  resolved_at: number | null;
  resolution_type: ResolutionType | null;
  resolution_root_cause: string | null;
  resolution_action_taken: string | null;
  resolution_preventive_measures: string | null;
  resolution_time_spent_minutes: number | null;
  assignee: Pick<User, 'id' | 'name' | 'role'> | null;
  device: DeviceInfo;
  timeline?: TimelineEntry[];
}

export interface AlertsResponse {
  alerts: Alert[];
  total: number;
  page: number;
  page_size: number;
  summary: {
    new: number;
    acknowledged: number;
    resolved: number;
    dismissed: number;
  };
}

export interface Device {
  device_id: string;
  type: string;
  company: string;
  name: string;
  location: string;
  timezone: string;
  floor_count?: number;
  installed_date?: string;
  reading_types: string[];
  alert_thresholds: Record<string, number>;
}

export interface AlertFilters {
  severity?: AlertSeverity;
  status?: AlertStatus[];
  device_id?: string;
  assigned_to?: string;
  q?: string;
  from?: number;
  to?: number;
  page?: number;
}

export interface ResolveFormValues {
  resolution_type: ResolutionType | '';
  root_cause: string;
  action_taken: string;
  preventive_measures: string;
  time_spent_minutes: string;
}

export interface AssignFormValues {
  assignee_id: string;
  note: string;
}
