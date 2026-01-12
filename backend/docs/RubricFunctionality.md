# Backend Functionality - User Stories and Tasks

## User Story 1: User Registration
[Issue #3](https://git.cs.dal.ca/courses/2025-Fall/csci-5308/AIMeetingMonitor/-/issues/3)

New users can create an account with secure credentials to access the AI Meeting Monitor platform.

### Related Tasks:
- [#10](https://git.cs.dal.ca/courses/2025-Fall/csci-5308/AIMeetingMonitor/-/issues/10) - Create users table with unique email index
- [#11](https://git.cs.dal.ca/courses/2025-Fall/csci-5308/AIMeetingMonitor/-/issues/11) - Implement password strength validator
- [#12](https://git.cs.dal.ca/courses/2025-Fall/csci-5308/AIMeetingMonitor/-/issues/12) - Build registration endpoint
- [#18](https://git.cs.dal.ca/courses/2025-Fall/csci-5308/AIMeetingMonitor/-/issues/18) - Create first set of user APIs

---

## User Story 2: Secure Login & Session Management
[Issue #4](https://git.cs.dal.ca/courses/2025-Fall/csci-5308/AIMeetingMonitor/-/issues/4)

Registered users can securely log in and maintain their session to access meetings and data safely.

### Related Tasks:
- [#13](https://git.cs.dal.ca/courses/2025-Fall/csci-5308/AIMeetingMonitor/-/issues/13) - Implement login and session management
- [#55](https://git.cs.dal.ca/courses/2025-Fall/csci-5308/AIMeetingMonitor/-/issues/55) - Add tests for authentication and user APIs

---

## User Story 3: Profile Management
[Issue #5](https://git.cs.dal.ca/courses/2025-Fall/csci-5308/AIMeetingMonitor/-/issues/5)

Users can view and update their profile information to keep account details current.

### Related Tasks:
- [#39](https://git.cs.dal.ca/courses/2025-Fall/csci-5308/AIMeetingMonitor/-/issues/39) - BE-7: Build profile management API

---

## User Story 4: Password Reset & Recovery
[Issue #6](https://git.cs.dal.ca/courses/2025-Fall/csci-5308/AIMeetingMonitor/-/issues/6)

Users who forgot their password can reset it securely to regain access to their account.

### Related Tasks:
- [#66](https://git.cs.dal.ca/courses/2025-Fall/csci-5308/AIMeetingMonitor/-/issues/66) - Implement mail sender service for password reset emails

---

## User Story 5: Automated Bot Joining
[Issue #1](https://git.cs.dal.ca/courses/2025-Fall/csci-5308/AIMeetingMonitor/-/issues/1)

The bot automatically joins scheduled meetings so users don't have to manually start the recording process.

### Related Tasks:
- [#57](https://git.cs.dal.ca/courses/2025-Fall/csci-5308/AIMeetingMonitor/-/issues/57) - Add backend scheduler to communicate with bot and handle summary/transcript updates

---

## User Story 6: View Meeting Summary
[Issue #19](https://git.cs.dal.ca/courses/2025-Fall/csci-5308/AIMeetingMonitor/-/issues/19)

Users can view comprehensive meeting information and summaries to review key points without watching the entire meeting.

### Related Tasks:
- [#33](https://git.cs.dal.ca/courses/2025-Fall/csci-5308/AIMeetingMonitor/-/issues/33) - BE-2: Implement meeting stats endpoint
- [#35](https://git.cs.dal.ca/courses/2025-Fall/csci-5308/AIMeetingMonitor/-/issues/35) - BE-1: Get all meeting information
- [#63](https://git.cs.dal.ca/courses/2025-Fall/csci-5308/AIMeetingMonitor/-/issues/63) - Add API endpoint to update meeting
- [#56](https://git.cs.dal.ca/courses/2025-Fall/csci-5308/AIMeetingMonitor/-/issues/56) - Add tests for meeting APIs

---

## User Story 7: Knowledge Extraction - Action Items
[Issue #23](https://git.cs.dal.ca/courses/2025-Fall/csci-5308/AIMeetingMonitor/-/issues/23)

Users can view extracted action items from meetings to track tasks and follow up on commitments.

### Related Tasks:
- [#35](https://git.cs.dal.ca/courses/2025-Fall/csci-5308/AIMeetingMonitor/-/issues/35) - BE-4: Implement last N highlights endpoint

---

## User Story 8: Knowledge Extraction - Events
[Issue #21](https://git.cs.dal.ca/courses/2025-Fall/csci-5308/AIMeetingMonitor/-/issues/21)

Users can see important events extracted from meetings to quickly identify key moments and decisions.

### Related Tasks:
- Integrated with highlights and meeting information endpoints

---

## User Story 9: Knowledge Extraction - Meeting Mood
[Issue #24](https://git.cs.dal.ca/courses/2025-Fall/csci-5308/AIMeetingMonitor/-/issues/24)

Users can understand the overall mood and sentiment of meetings to gauge team dynamics and meeting effectiveness.

### Related Tasks:
- Part of meeting summary and analytics features

---
    
## Summary

**Total User Stories:** 9  
**Total Tasks:** 15+ (Note: Some BE-* tasks were duplicates and consolidated)