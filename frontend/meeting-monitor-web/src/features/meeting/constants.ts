import type { ActionStatus, MeetingStatus, Platform, Priority } from "./types";

export const PLATFORMS: Platform[] = ["Zoom","Teams","Google Meet","Slack","Discord","LiveKit"];
export const STATUSES: MeetingStatus[] = ["scheduled","in_progress","completed","completed_error","analyzed"];
export const PRIORITIES: Priority[] = ["P1","P2","P3"];
export const ACTION_STATUSES: ActionStatus[] = ["open","done","blocked"];
