# Breakroom — Product Requirements Document (PRD)

**Document type:** Product Requirements Document  
**Product:** Breakroom (working name)  
**Status:** Implementation baseline — decisions marked TBD require product-owner confirmation  
**Primary design reference:** `breakroom_design_system.md`  
**Visual inspiration:** https://sameroom.org/  
**Document audience:** Coding agents, product, design, frontend, backend, QA, and future maintainers

---

## 0. Instructions to the coding agent

Treat this document as the product source of truth for implementation.

1. Read this document completely before implementing features.
2. Read `breakroom_design_system.md` and the component HTML files it references. The design-system file is the source of truth for visual tokens and canonical component markup.
3. Preserve the product scope, terminology, screen inventory, and business rules in this PRD.
4. Do not silently invent business rules. Items explicitly marked **TBD** must remain configurable or be isolated behind a clearly documented assumption until the product owner decides them.
5. Do not replace a required feature with a static mockup. Implement the underlying state, validation, persistence, permissions, and error handling appropriate to the phase.
6. Do not claim that an action succeeded unless the backend or authoritative service confirms it.
7. Keep employee and company-administration experiences separate in navigation and authorization, while sharing a coherent brand and design system.
8. Build in small, testable increments. Keep the application runnable after each phase.
9. Add tests for business rules, authorization, timer transitions, and important user journeys.
10. If the existing repository already contains code, inspect it before changing architecture, dependencies, naming, or conventions. Do not overwrite working functionality without understanding it.
11. Maintain a `README` with setup, environment variables, migrations, seed data, tests, and run commands.
12. Keep secrets, credentials, and private organization data out of source control, logs, analytics, and client bundles.

### Requirement language

- **MUST**: required for the defined scope.
- **SHOULD**: strongly recommended; document any deviation.
- **MAY**: optional or future capability.
- **TBD**: product decision not yet supplied. Do not treat it as settled.
- **MVP**: first usable release of the platform.
- **Future**: explicitly outside the initial MVP unless later approved.

---

# 1. Product summary

Breakroom is a mobile-first employee break management and social coordination platform, with a separate desktop-first company administration experience.

It combines two central capabilities:

1. **Break management:** Employees understand their available break allowance, plan break slots, start and end breaks, receive timer alerts, and review their break history and usage.
2. **Social coordination:** Employees connect with colleagues and broader communities, create and join circles, coordinate shared breaks, chat, suggest food, vote in polls, and prepare group order summaries.

The platform should feel like a social product that helps people make better use of their breaks—not a conventional HR system or employee-surveillance tool.

A company can configure break policies and manage its workforce. An employee can also use personal break tracking without belonging to a company.

## 1.1 Product goals

- Make break allowance and usage easy to understand.
- Make starting, tracking, and ending a break simple and reliable.
- Allow employees to flexibly divide their available break time into slots, within applicable policy limits.
- Make it easy to find colleagues or community members who want to take a break together.
- Support lightweight social coordination through circles, chat, food suggestions, polls, and group summaries.
- Give authorized company administrators clear tools to manage people, shifts, break policies, and aggregated usage.
- Maintain privacy, transparent permissions, and reliable server-synchronized break records.
- Provide a polished PWA experience on mobile, with a responsive employee experience on larger screens.
- Provide a desktop-first administration portal.

## 1.2 Product principles

1. **Employee-first:** The employee experience must feel useful and welcoming to employees.
2. **Social, not childish:** Warm, energetic, human, and approachable, while remaining usable and professional.
3. **Clear time accounting:** Planned break duration, elapsed break time, and total daily allowance are distinct concepts.
4. **Server-authoritative records:** Client clocks and browser lifecycle must not silently alter official break records.
5. **Privacy by default:** Availability sharing is controllable by the employee; company analytics should default to aggregation.
6. **No invented outcomes:** Pending, submitted, completed, approved, and rejected states must never be conflated.
7. **Progressive delivery:** Implement a reliable MVP before adding restaurant integrations, payments, promotions, or advanced intelligence.

---

# 2. Scope and release strategy

## 2.1 MVP scope

The MVP is the first coherent release of the two core product pillars: break management and social coordination, plus the minimum company tools required to configure and administer an organization.

### Employee MVP

- Registration, login, email verification, and onboarding.
- Personal break tracking without an organization.
- Organization joining/invitation flow.
- Employee profile and work information.
- Daily break allowance display.
- Flexible break planning within applicable allowance/policy.
- Start, monitor, and end a break.
- Server-synchronized timer and break records.
- Break warning and overtime states.
- Break overview and history.
- Company circles and cross-company communities.
- Circle discovery, creation, membership, and invitations/requests.
- Circle member list and availability controls.
- Circle chat.
- Food suggestions and polls.
- Group order summary as a coordination artifact only.
- Activity feed and notifications.
- Theme and notification preferences.
- Privacy and account settings.

### Company MVP

- Admin authentication and organization setup.
- Invite employees.
- Employee directory and employee details.
- Department and team organization.
- Shift management, to the extent needed for policy assignment.
- Break policy creation/configuration and assignment.
- Administrative overview with relevant operational metrics.
- Aggregated break analytics.
- Roles and permissions sufficient to protect administrative actions.
- Audit records for important administrative and policy changes.
- Organization and workspace settings.

### Platform MVP foundations

- Responsive PWA shell.
- Light and dark themes.
- Authentication and authorization.
- Persistent storage and migrations.
- Server-authoritative break session handling.
- Notification event model and in-app notification center.
- Offline/reconnection feedback and safe synchronization behavior.
- Validation, error handling, logging, and automated tests.
- Accessible interaction patterns.

## 2.2 Explicitly future / not MVP

Do not implement these as production capabilities unless the product owner approves a scope change:

- Restaurant/café advertising or sponsored promotions.
- Restaurant partnerships and merchant management.
- Food ordering integrations.
- Online payment, checkout, or payment processing.
- Delivery tracking or delivery fulfillment.
- Automated restaurant discovery based on live merchant inventory.
- Advanced AI analytics or predictive recommendations.
- Employee performance scoring or productivity ranking.
- Payroll integration or automatic salary deductions.
- Automated disciplinary or penalty decisions.

The design may leave room for these capabilities, but MVP navigation and workflows must not imply they already exist.

## 2.3 Release phases

| Phase | Scope | Exit condition |
|---|---|---|
| 0 — Repository and foundation | Inspect repository, establish architecture, environments, database, auth foundations, design tokens, app shells | Application runs locally; schema and core navigation exist; setup documented |
| 1 — Identity and organization | Registration/login, profiles, organization setup, invitations, roles | Users can securely sign in; organization membership and permissions work |
| 2 — Break management | Policies, allowances, planning, sessions, timer, history | End-to-end break lifecycle works with server-authoritative time |
| 3 — Social MVP | Circles, membership, availability, chat, food suggestions, polls, group summary | Members can coordinate a break and food decision end to end |
| 4 — Notifications and resilience | Notification center, preferences, event delivery, offline/reconnect handling | Important events reach the right users and app state recovers safely |
| 5 — Admin and analytics completion | People, shifts, policy assignment, aggregated dashboards, audit logs, exports as approved | Authorized admins can manage the organization and review aggregated usage |
| 6 — Hardening and release | Accessibility, security review, performance, QA, PWA installation, deployment | Release criteria in Section 20 are met |

The exact implementation order may be adjusted based on repository constraints, but dependencies and exit conditions must be respected.

---

# 3. Users, roles, and permissions

## 3.1 User types

### A. Personal employee

A user who tracks breaks without joining a company.

- Can configure personal break tracking preferences.
- Can create and manage personal break plans, subject to personal settings.
- Can view their own sessions and history.
- Can use eligible social/community features.
- Does not receive or administer a company policy unless they join an organization.

### B. Organization employee

A user associated with a company.

- Can view their assigned break policy and relevant work information.
- Can plan and track breaks within the effective policy.
- Can participate in permitted company circles and communities.
- Can control optional availability sharing.
- Can view their own break history and permitted insights.
- Cannot change company-controlled policy values unless separately authorized.

### C. Company administrator

A user authorized to manage an organization.

Expected capabilities, subject to role configuration:

- Manage organization profile and workspace settings.
- Invite and manage employees.
- Manage departments and teams.
- Configure shifts and break policies.
- Assign policies.
- View permitted organization analytics.
- Manage administrative settings and roles.
- Review audit logs.

### D. Manager or delegated administrator

A future or configurable role for limited administration.

- Permissions must be explicitly assigned.
- Do not assume all managers can view all employee-level records.
- Do not grant access merely because a user belongs to a department or team.

### E. Community/circle member

A user participating in a circle. This is a membership role, not necessarily a separate account type.

Possible circle roles include owner/admin and member. Exact permissions are specified in Section 8 and any unresolved details are marked TBD.

## 3.2 Authorization principles

- Authorization MUST be enforced on the server for every protected operation.
- Hiding a button in the frontend is not authorization.
- A user may access only organizations, employees, sessions, circles, messages, and records they are entitled to access.
- Organization-scoped data must always be scoped to the authenticated organization context.
- Cross-company community membership must not expose a member's private employment information.
- Employee availability sharing must respect the employee's privacy setting and audience.
- Administrative access to individual break records must be purpose-limited and permission-controlled. The default company dashboard should use aggregated information.
- All important role and policy changes should be auditable.

## 3.3 Permission matrix — baseline

| Capability | Personal employee | Organization employee | Circle owner/admin | Company admin |
|---|---:|---:|---:|---:|
| Manage own profile | Yes | Yes | Yes | Yes |
| View own break history | Yes | Yes | Yes | Yes |
| Manage personal allowance | Yes, personal settings | Only if policy permits | Same as employee | Configure policy |
| Start/end own break | Yes | Yes | Yes | If also an employee |
| View own assigned policy | N/A | Yes | Same as employee | Yes |
| Manage organization policy | No | No | No | Yes, if authorized |
| Invite organization employees | No | No | No | Yes, if authorized |
| Create/manage a circle | Subject to community rules | Subject to community rules | Yes, within circle scope | Not automatically |
| Manage circle membership | Own requests only | Own requests only | Yes, within circle scope | Not automatically |
| Read circle messages | Member only | Member only | Member only | Not automatically |
| View organization aggregated analytics | No | No | No | Yes, if authorized |
| View individual employee records | Own records | Own records | No | Only with explicit permission and purpose |
| Manage roles and audit settings | No | No | Circle roles only | Yes, if authorized |

The exact role names, permission granularity, and whether a company administrator may also use employee features are implementation decisions to document and validate.

---

# 4. Core domain concepts and terminology

Use consistent terminology throughout code, database, UI, APIs, and tests.

- **Organization:** A company/workspace.
- **Employee:** A user who belongs to an organization.
- **Department:** An organizational grouping.
- **Team:** A smaller grouping within an organization or department.
- **Shift:** A work period used to contextualize schedules and applicable policies.
- **Break policy:** Rules defining a user's applicable break allowance and constraints.
- **Daily allowance:** The total break time available for the applicable day, as determined by personal settings or company policy.
- **Break slot:** A planned interval or duration allocated within a daily allowance.
- **Break session:** An actual break event with authoritative start and end timestamps.
- **Circle:** A social group.
- **Company circle:** A circle associated with one organization.
- **Community:** A circle that may include people from different organizations.
- **Availability:** An employee's optional indication that they are available for a shared break.
- **Food suggestion:** A proposed food/place/option shared in a circle.
- **Poll:** A vote among food suggestions or other circle options.
- **Group order summary:** A record of member selections and quantities for coordination; not a checkout or payment.
- **Notification:** An event-derived item delivered to a recipient.
- **Activity feed:** A user-facing timeline of relevant events.
- **Audit log:** A protected record of important administrative/security changes.

Do not use “planned break duration” and “daily allowance” interchangeably.

---

# 5. Break management requirements

## 5.1 Allowance source and precedence

The platform supports flexible break allowance configuration.

- A personal user can configure their own personal break allowance.
- An organization employee is governed by the applicable company-assigned policy where one exists.
- Company-controlled values must be clearly identified as policy-controlled and read-only to the employee.
- The UI must explain the effective allowance and, where useful, its source.
- The effective policy must be determined consistently by the backend.

**TBD — policy precedence:** Define how organization-wide, department, team, shift, and individual overrides interact. Until confirmed, implement a single explicit effective-policy resolution service rather than scattering precedence rules across the frontend.

**TBD — policy calendar:** Define timezone, workday boundary, overnight shift handling, holidays, and what happens when a shift crosses midnight.

**TBD — allowance accounting:** Define whether the allowance resets by calendar day, scheduled workday, or shift; whether unused time expires; and whether any carryover exists. Do not assume carryover.

## 5.2 Break planning

Employees can divide their available daily allowance into flexible slots.

The planner MUST allow users to:

- View total daily allowance.
- View planned slots.
- View remaining unallocated allowance.
- Add a slot.
- Edit a slot.
- Delete a slot.
- See validation errors before saving invalid plans.
- Understand which values are personal and which are policy-controlled.

Validation MUST prevent:
- Planned slot durations whose sum exceeds the effective allowance.
- Invalid or negative durations.
- Invalid time ranges.
- Overlapping slots where the selected scheduling model disallows overlap.
- Slots outside allowed work/shift boundaries where those boundaries are configured.

**TBD — scheduling model:** Confirm whether a slot is a planned start time plus duration, a fixed start/end interval, or either. Use one canonical backend representation and keep the UI consistent.

**TBD — edits during an active session:** Define whether a user can edit or delete a slot after its associated session has started.

Planning is not the same as recording an actual break. A planned slot must not be treated as an actual session until the user starts it.

## 5.3 Starting a break

When an employee starts a break:

1. The client submits a start request.
2. The server validates the authenticated user, applicable policy, current state, and any configured constraints.
3. The server records the authoritative start timestamp.
4. The server creates or transitions the break session to running.
5. The client receives the authoritative session data and displays the timer.
6. The system emits the appropriate break-start event and notification if configured.

The client must handle:
- Successful start.
- Already-active session.
- Not eligible under current policy.
- Network failure.
- Duplicate submission.
- Policy changed since the page was loaded.
- Session conflict from another device/tab.

Use idempotency or equivalent duplicate-request protection for start/end operations.

**TBD — concurrent sessions:** Decide whether an employee can have more than one active break session. Recommended baseline: at most one active break session per employee at a time.

**TBD — unscheduled breaks:** The previous product direction allows an unscheduled start from an idle state, but whether this is allowed under every company policy must be configurable and confirmed.

## 5.4 Timer behavior

The timer MUST be based on server-authoritative timestamps, not on a client-side interval as the source of truth.

- Store the server start timestamp.
- Calculate elapsed time from the authoritative start timestamp.
- Calculate remaining planned duration from the planned duration and authoritative elapsed time.
- Recompute when the page opens, resumes, regains connectivity, or receives updated session data.
- A browser being closed, suspended, refreshed, or backgrounded must not reset the session.
- A client timer may update the display between server synchronizations, but it must not determine the official record.
- Handle timezone and daylight-saving display correctly; store timestamps in a consistent timezone-aware format, normally UTC.
- Do not depend on a browser tab remaining active to measure elapsed time.

### Required session state model

Use the following conceptual lifecycle:

`Idle → Scheduled → Running → Warning → Overtime → Completed`

Interpretation:

- **Idle:** No active session.
- **Scheduled:** A future planned slot exists.
- **Running:** An actual break session is active and within its planned duration.
- **Warning:** The session is approaching its planned end based on configured warning threshold.
- **Overtime:** The session has exceeded its planned duration and has not ended.
- **Completed:** The session has been ended and persisted.

Warning and overtime may be derived states based on timestamps rather than separately persisted statuses. The implementation must choose a consistent model and document it.

A user may start an unscheduled session from Idle if policy permits.

### Critical distinction

Exceeding the duration of an individual planned break does NOT automatically mean the employee has exceeded the total daily allowance.

The system must calculate separately:

1. Planned duration for the current slot/session.
2. Elapsed duration of the current session.
3. Total actual break time accumulated for the applicable day/shift.
4. Remaining daily allowance.
5. Whether the current session has exceeded its planned duration.
6. Whether total daily allowance has been exceeded.

These states must not be conflated in calculations, UI, analytics, or notifications.

## 5.5 Warning and overtime

- Warning threshold must be configurable.
- The warning state must be visually distinct and communicated with text, not color alone.
- Overtime must be visibly distinct from a normal running session.
- Daily allowance exceeded must be a separate state from individual-session overtime.
- Notifications must not be duplicated on every refresh or reconnect.
- If a warning threshold is changed while a session is active, define whether the new threshold applies immediately. **TBD.**

## 5.6 Ending a break

When the employee ends a break:

1. The client sends an end request with the session identifier.
2. The server validates ownership and current state.
3. The server records the authoritative end timestamp.
4. The server calculates the actual duration.
5. The server updates daily usage and remaining allowance.
6. The session becomes completed.
7. The client refreshes its break summary and history.
8. The system emits completion and, if applicable, allowance-exceeded events.

Handle duplicate end requests safely. A completed session must not be silently overwritten by a later client request.

**TBD — early end:** Confirm whether early-ended sessions consume only actual elapsed time. Recommended behavior is to account for actual elapsed time, but this must be approved.

**TBD — correction workflow:** Define whether employees or admins can correct an incorrectly recorded session, who may approve corrections, and how corrections are audited. Never silently edit historical records.

## 5.7 Break history and insights

Employees can view:
- Date.
- Start time.
- End time.
- Actual duration.
- Planned duration, if applicable.
- Status.
- Relevant allowance context.

Break insights may summarize:
- Total break time used.
- Remaining allowance for the applicable day.
- Historical usage trends.
- Planned versus actual duration.

Do not create employee productivity scores or imply that break duration alone measures performance.

---

# 6. Social circles and communities

## 6.1 Circle types

Two circle types are required:

### Company circle

- Associated with a single organization.
- Intended for colleagues.
- Membership and discoverability are governed by organization and circle settings.
- Must not expose one organization's private data to another organization.

### Cross-company community

- May include users from different organizations.
- Supports social connections beyond a single employer.
- Must not expose private employment information.
- Must have explicit membership and visibility rules.

**TBD — discoverability:** Define whether communities are public, searchable by all signed-in users, invitation-only, or support multiple visibility settings.

## 6.2 Circle creation

A user may create a circle where permitted.

Capture at minimum:
- Name.
- Description.
- Circle type.
- Optional image/avatar.
- Membership/visibility configuration.
- Creator/owner.

Validate required fields, uniqueness rules if any, and type-specific constraints.

**TBD:** Decide whether company circles can be created by any employee, only administrators, or designated circle creators.

## 6.3 Membership lifecycle

Support:
- Invitation.
- Join request.
- Approval or rejection where required.
- Accepted membership.
- Leaving a circle.
- Removal by an authorized circle administrator.
- Pending state.
- Expired or revoked invitation/request where applicable.

Do not show private circle content to non-members unless the circle's explicit visibility policy permits it.

**TBD:** Define whether a circle must always have an owner, what happens when the owner leaves, and whether membership limits exist.

## 6.4 Circle overview

Display:
- User's circles.
- Recent conversations.
- Active members, subject to availability privacy.
- Upcoming group breaks.
- Pending invitations.
- Discover communities action.

Provide useful empty states for users with no circles.

## 6.5 Circle details

Display:
- Circle name and description.
- Members.
- Current availability where members have chosen to share it.
- Recent activity.
- Group break plans.
- Food polls.
- Entry point to chat.

## 6.6 Availability

- Availability sharing is optional and controlled by the employee.
- The employee must understand who can see their availability.
- Availability must not be inferred from an active break session unless the employee has explicitly enabled that behavior.
- Availability must be scoped to the allowed audience.
- Users must be able to turn availability sharing off.
- Do not expose employer, department, shift, or other private work details to cross-company community members by default.

**TBD:** Define availability statuses, expiration/timeout, and whether availability is manually set or can be linked to break scheduling.

## 6.7 Circle chat

Chat must support:
- Sending and receiving text messages.
- Member identity/avatar.
- Timestamps.
- Message composer.
- Reactions.
- Food suggestion previews.
- Poll previews.
- Group break announcements.
- Unread divider/state.
- Pagination or incremental history loading.
- Sending, delivered, and failed/retry states where supported.
- Reconnection behavior.

Messages must be visible only to authorized circle members.

Handle:
- Duplicate sends.
- Retry after failure.
- Ordering and timestamps.
- New messages while viewing the conversation.
- Membership changes.
- Deleted/removed members where applicable.
- Notification deep links.

**TBD:** Define editing/deleting messages, attachments, moderation/reporting, retention, message search, and content limits. Do not implement file uploads or public direct messaging unless separately approved.

## 6.8 Food suggestions and polls

Members can:
- Suggest food options.
- Create a poll from options.
- Vote.
- See voting progress.
- View results and the winning option.
- See who voted where permitted.

Poll requirements:
- A poll belongs to a circle.
- Poll options have stable identifiers.
- Votes are associated with an authenticated member.
- The backend validates membership and voting eligibility.
- Repeated votes must follow the configured voting rule.
- Poll results must be computed from persisted votes.
- Poll status and closing behavior must be explicit.

**TBD:** Define single-choice versus multiple-choice voting, vote changes, poll duration/closing time, tie handling, anonymity, and whether the creator can close a poll early.

Do not present an unfinalized poll as having a confirmed winner.

## 6.9 Group order summary

This is a coordination artifact only in MVP.

It may include:
- Food options.
- Member selections.
- Quantities.
- Estimated group total when known.
- Confirmation status.

It MUST NOT imply:
- Payment has been collected.
- A restaurant order has been placed.
- Delivery has been arranged.
- A merchant has accepted the order.

Use clear statuses such as Draft and Confirmed by group. Additional statuses must be approved and must describe only what the system can verify.

**TBD:** Define who can create/edit the summary, whether members can change selections after confirmation, and how totals are calculated when prices are missing.

---

# 7. Activity and notification requirements

## 7.1 Notification events

Support notification events for:

- Break started, where relevant.
- Break warning.
- Break overtime or allowance exceeded, according to preferences.
- Break completed.
- New circle message.
- Circle invitation.
- Join request.
- Join request decision.
- Food suggestion.
- Poll finalized/results available.
- Group break scheduled or updated.
- Group order summary updated, if enabled.

Each notification should have:
- Unique identifier.
- Recipient.
- Event type.
- Related entity/deep-link target.
- Created timestamp.
- Read/unread state.
- Optional expiration.
- Delivery channel/status where applicable.
- Duplicate-prevention key or equivalent.

## 7.2 Notification behavior

- Users can configure notification preferences.
- Required security/account messages may not be suppressible if legally or operationally necessary; exact categories are TBD.
- In-app notification records must be persisted.
- Notifications must navigate to the relevant screen/entity.
- Duplicate events must not create duplicate user-visible notifications.
- A notification must not disclose content to a user who no longer has access to the target entity.
- Permission-denied push notifications must not break in-app notifications.

## 7.3 Channels

MVP baseline:
- In-app notification center.
- Browser/PWA push notifications where supported and explicitly permissioned.

**TBD:** Email and other delivery channels, retry policy, quiet hours, notification grouping, and retention.

## 7.4 Activity feed

The activity feed is a user-facing view of relevant social and break events. It is not the same as the administrative audit log.

The feed must:
- Be scoped to the signed-in user.
- Respect entity access and privacy.
- Provide timestamps and deep links.
- Support empty and loading states.

---

# 8. Employee application information architecture and screen requirements

The employee app is a mobile-first PWA with five primary navigation destinations:

1. Home
2. Breaks
3. Circles
4. Activity
5. Profile

A persistent active-break indicator should remain accessible above the bottom navigation while a break is running, without obscuring primary controls.

## 8.1 Authentication and onboarding

### Screens

1. Login
2. Registration
3. Email verification
4. Welcome onboarding
5. Join organization
6. Work setup

### Requirements

- Provide clear validation and error messages.
- Do not reveal whether an email belongs to an account through insecure error wording.
- Support the personal-user path without organization membership.
- Support joining an organization through an approved invitation/join mechanism.
- Clearly distinguish user-entered information from organization-controlled information.
- Explain relevant permissions and privacy settings.
- Do not require social/community participation to use break tracking.

**TBD:** Authentication methods, password policy, SSO, MFA, invitation token lifetime, organization verification method, and account recovery process.

## 8.2 Home dashboard

Must show:
- Welcome message.
- Current date.
- Remaining daily allowance.
- Total allowance.
- Usage progress.
- Start Break action.
- Upcoming break slots.
- Active break status when applicable.
- Recent circle activity.
- New messages/notifications.
- Quick access to circles.

The primary action must be obvious and must reflect the actual session state. If a break is already active, the action should take the user to that session rather than create a second one.

## 8.3 Break screens

### Break overview

- Allowance summary.
- Planned slots.
- Current/active session if any.
- Remaining allowance.
- Links to planner, history, and insights.

### Break planner

- Daily schedule/timeline.
- Slot list.
- Add/edit/delete actions.
- Available allowance calculation.
- Policy constraints and validation.

### Add/edit slot

- Time/duration controls consistent with the chosen scheduling model.
- Validation.
- Save/cancel actions.
- Clear display of remaining allowance after the change.

### Active break

- Large countdown timer.
- Start timestamp.
- Planned duration.
- Remaining daily allowance.
- Progress indicator.
- End Break action.
- Optional action to find available colleagues.

Required states:
- Normal running.
- Approaching planned end.
- Individual planned duration exceeded.
- Daily allowance exceeded.
- Completed.
- Temporarily disconnected/reconnecting.

### Break history

- Chronological list.
- Date filters or pagination if required.
- Session detail navigation.
- Empty state.

### Break details

- Actual start/end.
- Actual duration.
- Planned duration, if any.
- Status and allowance context.
- Correction history if correction workflow is approved.

### Break insights

- Usage summary.
- Historical trends.
- Planned-versus-actual comparison.
- Clear explanation of metrics.
- No productivity score.

## 8.4 Circle screens

### Circles overview

- Existing circles.
- Recent chats.
- Active members/availability where permitted.
- Upcoming group breaks.
- Invitations.
- Discover action.

### Discover circles

- Separate or filter company circles and communities.
- Search/filter only according to actual visibility rules.
- Show enough information to decide whether to join.
- Support request/invitation states.

### Create circle

- Name, description, type, visibility, and optional image.
- Type-specific validation.
- Clear confirmation.

### Circle details

- Circle identity.
- Members.
- Availability.
- Activity.
- Group break plans.
- Polls.
- Chat.

### Circle chat

- Message list.
- Composer.
- Reactions.
- Food suggestions.
- Poll cards.
- Group break announcements.
- Unread and send states.

### Circle availability

- Members' shared availability.
- Privacy explanation.
- Optional filtering by available members.
- No exposure of hidden availability.

### Food polls

- Active polls.
- Option list.
- Voting controls.
- Results.
- Finalized state.

### Group order summary

- Food choices.
- Member selections.
- Quantities.
- Known estimates.
- Confirmation status.
- Explicit non-payment/non-ordering explanation where needed.

### Circle members

- Member list.
- Role indicators where appropriate.
- Availability only where shared.
- Member actions based on permissions.

### Join requests and invitations

- Pending invitations.
- Requests sent/received as appropriate.
- Accept/decline/cancel actions based on role.
- Clear pending/accepted/rejected/expired states.

## 8.5 Activity screens

### Notification center

- Unread/read states.
- Event category.
- Timestamp.
- Deep link.
- Mark read behavior.
- Empty state.

### Activity feed

- Relevant user-facing activity.
- Chronological grouping.
- Deep links.
- Loading/empty/error states.

### Notification preferences

- Category-level preferences.
- Push permission status where relevant.
- Clear distinction between in-app and push delivery.

## 8.6 Profile and settings screens

### My profile

- Display name and profile information.
- Avatar.
- Relevant social profile fields.

### Work information

- Organization.
- Department/team.
- Shift/work information when available and permitted.
- Clearly identify fields controlled by the organization.

### Account settings

- Account identity and security entry points.
- Account management actions.

### Privacy and security

- Availability sharing.
- Community/profile visibility.
- Session/account security controls.
- Clear descriptions of what other users and administrators can see.

### App preferences

- Light/dark/system theme if system preference is supported.
- Notification preferences.
- Relevant display preferences.

### Help and support

- Help content/contact path.
- Report a problem path if implemented.
- Do not display fake support channels.

---

# 9. Company administration portal

The administration experience is desktop-first and separate from employee navigation.

## 9.1 Admin shell

- Persistent left sidebar.
- Top bar.
- Page title.
- Breadcrumbs.
- Main content area.
- Responsive behavior for smaller screens.
- Organization context always clear.

Primary navigation:
1. Overview
2. People
3. Scheduling
4. Analytics
5. Administration
6. Billing

Billing screens are in the design inventory, but live subscription processing is not a required MVP capability unless the product owner confirms it.

## 9.2 Company onboarding screens

1. Admin login
2. Company registration
3. Company verification
4. Organization setup
5. Initial workspace
6. Invite employees

Organization verification and billing/payment details are TBD. Do not fabricate verification outcomes or payment integrations.

## 9.3 Overview

Display:
- Total employees.
- Employees currently on break.
- Active break sessions.
- Break usage overview.
- Department-level aggregated statistics.
- Shift-level activity.
- Recent administrative activity.

Metrics must be computed from persisted records and clearly define their date range and denominator.

Avoid individual employee ranking or surveillance-oriented presentation.

## 9.4 People

Screens:
- Employee directory.
- Employee details.
- Departments.
- Teams.
- Invitations.

Requirements:
- Search.
- Filters.
- Employee status.
- Department.
- Role.
- Invitation status.
- Permission-controlled employee details.
- Clear distinction between invited, active, suspended, and removed states if those states are implemented.

**TBD:** Define employee lifecycle, deactivation, reactivation, deletion, transfer between departments, and offboarding behavior.

## 9.5 Scheduling and policies

Screens:
- Shift management.
- Break policies.
- Policy assignment.

Administrators can configure, as supported by the agreed policy model:
- Daily allowance.
- Break rules.
- Applicable schedules.
- Department-specific policies.
- Employee policy assignments.

Requirements:
- Validate policy configuration.
- Show who/what a policy applies to.
- Show the effective policy for an employee.
- Prevent ambiguous overlapping assignments or resolve them with an explicit documented rule.
- Record important policy changes in audit logs.
- Explain whether a policy change affects current/future sessions.

**TBD:** Exact policy fields, time units, minimum/maximum break duration, warning thresholds, unscheduled break permission, grace periods, penalty rules (if any), policy effective dates, and override precedence.

No automatic salary deduction, disciplinary action, or penalty calculation is part of the MVP.

## 9.6 Analytics

Screens:
- Break analytics.
- Department analytics.
- Shift analytics.
- Compliance overview.
- Reports.
- Trends and insights.

Requirements:
- Use aggregated metrics by default.
- Include date range and filters.
- Define each metric and denominator.
- Avoid misleading comparisons across different shifts, policy types, or workday definitions.
- Restrict individual-level drill-down to explicit authorized permissions.
- Make exports permission-controlled and auditable.

**TBD:** Exact metrics, retention window, export formats, scheduled reports, and whether individual-level drill-down is required.

## 9.7 Administration

Screens:
- Organization profile.
- Workspace settings.
- Notification configuration.
- Security settings.
- Roles and permissions.
- Audit logs.
- Subscription and billing.

Requirements:
- Protect settings with server-side authorization.
- Audit changes to roles, policies, security settings, and organization details.
- Audit log records should identify actor, action, target, timestamp, and relevant before/after values where safe.
- Never store passwords, secrets, or sensitive tokens in audit payloads.

Billing interface may be prepared visually, but payment processing and subscription lifecycle are TBD/out of MVP.

---

# 10. Data model — logical entities

This is a logical model, not a mandate to use a particular database or ORM. Inspect the repository and choose a suitable implementation. Preserve entity boundaries and relationships.

## 10.1 Identity and organization

### User
Suggested fields:
- id
- email / normalized email
- authentication provider reference or password hash (never plaintext password)
- display name
- avatar reference
- account status
- created_at
- updated_at
- last_login_at

### UserProfile
- user_id
- personal profile fields
- locale
- timezone
- preference fields

Do not collect personal data without a product need.

### Organization
- id
- name
- slug or stable identifier
- status
- timezone
- settings
- created_at
- updated_at

### OrganizationMembership
- id
- organization_id
- user_id
- role reference
- membership status
- joined_at
- ended_at, if applicable

### Department
- id
- organization_id
- name
- status

### Team
- id
- organization_id
- department_id, optional
- name
- status

### Invitation
- id
- organization_id
- invited email/user reference
- inviter_user_id
- token hash/reference
- status
- expires_at
- accepted_at
- created_at

## 10.2 Roles and permissions

### Role
- id
- scope (platform, organization, circle)
- name
- description

### Permission
- id
- stable permission key
- description

### RolePermission
- role_id
- permission_id

### UserRole / MembershipRole
- user_id or membership_id
- role_id
- scope identifier

Use the repository's existing authorization model if one exists, but enforce equivalent scoped permissions.

## 10.3 Shifts and break policies

### Shift
- id
- organization_id
- name
- start/end or schedule representation
- timezone/context
- status

### BreakPolicy
- id
- organization_id, nullable for personal policy
- name
- policy configuration
- effective dates
- status
- created_by
- updated_by
- timestamps

### PolicyAssignment
- id
- policy_id
- target type (organization, department, team, employee, or other approved scope)
- target id
- effective_from
- effective_until
- assigned_by
- timestamps

### PersonalBreakSettings
- user_id
- personal allowance/configuration
- timezone
- applicable reset configuration, once defined
- timestamps

Do not encode unresolved policy precedence as implicit database ordering.

## 10.4 Break planning and records

### BreakPlan / BreakSlot
- id
- user_id
- applicable date/workday reference
- planned start or start/end representation
- planned duration
- status
- source (personal or policy-related context)
- created_at
- updated_at

### BreakSession
- id
- user_id
- organization_id, nullable for personal user
- break_slot_id, nullable for unscheduled session
- policy_id/reference effective at start, where applicable
- started_at (authoritative timestamp)
- ended_at (nullable until completed)
- planned_duration (snapshot if applicable)
- actual_duration (derived or persisted consistently)
- status
- created_at
- updated_at

### BreakAdjustment (only if correction workflow is approved)
- id
- break_session_id
- requested_by
- approved_by
- reason
- previous values
- new values
- created_at

Important: preserve enough policy context to explain how a session was evaluated at the time. A later policy change must not silently rewrite historical facts.

## 10.5 Circles and social membership

### Circle
- id
- name
- description
- type (company or community)
- organization_id, nullable for cross-company community
- visibility
- owner_user_id
- avatar reference
- status
- created_at
- updated_at

### CircleMembership
- id
- circle_id
- user_id
- role
- status
- joined_at
- left_at

### CircleInvitation / JoinRequest
- id
- circle_id
- sender/requester_user_id
- recipient_user_id or invitation destination
- status
- expires_at
- responded_at
- created_at

### Availability
- id
- user_id
- status
- audience/scope
- starts_at
- expires_at
- updated_at

Do not expose availability beyond its configured audience.

## 10.6 Chat and social coordination

### Message
- id
- circle_id
- sender_user_id
- message type
- body/content
- created_at
- edited_at, if supported
- deleted_at, if supported

### MessageReaction
- id
- message_id
- user_id
- reaction
- created_at

### FoodSuggestion
- id
- circle_id
- suggested_by
- title/description
- optional known price and currency
- optional external reference
- status
- created_at

### Poll
- id
- circle_id
- created_by
- question
- status
- closes_at, if configured
- finalized_at
- created_at

### PollOption
- id
- poll_id
- label
- optional food_suggestion_id

### PollVote
- id
- poll_id
- option_id
- user_id
- created_at
- updated_at

Enforce the selected voting rule on the server.

### GroupOrderSummary
- id
- circle_id
- created_by
- status
- currency, if known
- estimated_total, if calculable
- created_at
- updated_at

### GroupOrderItem / MemberSelection
- id
- summary_id
- user_id
- food option/reference
- quantity
- known unit price, if available
- status

This model must not imply payment or merchant order placement.

## 10.7 Notifications and audit

### Notification
- id
- recipient_user_id
- event_type
- title/body or safe payload
- related entity type/id
- read_at
- expires_at
- deduplication key
- created_at

### NotificationPreference
- user_id
- event_type/category
- in_app_enabled
- push_enabled
- other channel preferences only if implemented

### PushSubscription
- user_id
- endpoint and encrypted/secure subscription material
- device metadata as needed
- created_at
- last_used_at

### AuditLog
- id
- actor_user_id
- organization_id/scope
- action
- target type/id
- safe before/after metadata
- timestamp
- request/correlation identifier

Audit logs must be access-controlled and append-oriented. Do not put secrets or unnecessary sensitive content in them.

---

# 11. API and service behavior

The exact API style is implementation-dependent. Use consistent resource naming, validation, authentication, authorization, error formats, and pagination.

At minimum, the backend needs service boundaries for:

- Authentication and account management.
- User profile.
- Organization and membership.
- Invitations.
- Departments and teams.
- Shifts.
- Break policies and policy assignments.
- Break plans/slots.
- Break sessions and authoritative timer calculations.
- Break history and insights.
- Circles and membership.
- Availability.
- Messages and reactions.
- Food suggestions.
- Polls and votes.
- Group order summaries.
- Notifications and preferences.
- Admin analytics.
- Roles and permissions.
- Audit logs.
- Organization settings.

## 11.1 API requirements

- Validate all input on the server.
- Enforce authorization on every read and write.
- Use stable IDs.
- Use pagination for potentially large lists.
- Use filtering/sorting only through validated parameters.
- Return consistent error structures.
- Use idempotency or conflict handling for operations such as starting/ending sessions and submitting votes.
- Avoid exposing internal stack traces or secrets.
- Do not trust client-supplied organization IDs, role names, totals, or authoritative timestamps.
- Use server timestamps for official event records.
- Use transactions where multiple records must change atomically.
- Define concurrency behavior for break sessions, votes, membership, and policy assignment.
- Keep API contracts documented and tested.

## 11.2 Real-time behavior

The application may use WebSockets, server-sent events, or another suitable mechanism for:
- New circle messages.
- Message delivery updates.
- Poll updates.
- Membership events.
- Availability changes.
- Relevant notifications.

Real-time delivery is a transport optimization, not the only source of truth. On reconnect, clients must reconcile with persisted server state.

**TBD:** Select the real-time transport based on the existing stack and deployment constraints.

---

# 12. PWA, offline, and synchronization requirements

## 12.1 PWA

- Installable PWA where supported.
- Responsive application shell.
- Correct icons, manifest, and metadata.
- Safe-area-aware mobile layout.
- Update prompt/strategy.
- Clear network status.

## 12.2 Offline behavior

The platform must not pretend that an offline action has been confirmed by the server.

When offline:
- Show an offline indicator.
- Preserve safe, non-sensitive cached shell/navigation where appropriate.
- Do not create an authoritative break start/end record locally.
- If an action is queued, clearly show that it is pending synchronization and define conflict behavior before enabling it.
- Avoid duplicate submissions after reconnection.
- Re-fetch/reconcile active session, allowance, policy, circle membership, messages, and notification state when connectivity returns.

**Recommended baseline:** Break start/end requires server confirmation. If the network is unavailable, explain that the action could not yet be confirmed. Do not display a false successful start or end.

**TBD:** Decide which read-only content is cached, whether chat messages may be queued, and how queued message conflicts are handled.

## 12.3 Timer and background behavior

- Timer calculations must survive browser closure and background suspension because the server stores start time.
- Do not promise that every mobile browser will reliably execute background JavaScript or deliver local notifications at an exact second.
- Use server timestamps and supported push mechanisms where possible.
- Reconcile timer state when the application resumes.

---

# 13. Security, privacy, and trust

Security and privacy are product requirements, not a final polish task.

## 13.1 Authentication and session security

- Secure authentication implementation.
- Secure password storage if password authentication is used.
- Session expiration and revocation.
- Secure account recovery.
- Optional MFA/SSO only if approved and supported.
- Rate limiting for authentication and sensitive operations.
- No secrets in frontend bundles or source control.

## 13.2 Authorization and tenant isolation

- Enforce organization boundaries server-side.
- Prevent insecure direct-object-reference access.
- Verify circle membership before reading messages or private circle content.
- Verify user ownership before accessing personal break sessions.
- Scope administrative data to the authorized organization.
- Prevent cross-company communities from exposing organization-private records.

## 13.3 Data minimization

- Collect only fields needed for product functionality.
- Do not expose private work details in social contexts by default.
- Do not use break data to create employee performance scores.
- Do not log message contents or personal information unnecessarily.
- Define retention and deletion policies before production release.

## 13.4 Privacy controls

- Employee controls availability sharing.
- Explain who can see availability.
- Company analytics default to aggregated views.
- Individual records require explicit permission and legitimate product purpose.
- Social membership does not grant access to private employment information.

## 13.5 Auditability

Audit important events, including:
- Role/permission changes.
- Break policy creation and changes.
- Policy assignment changes.
- Organization security/settings changes.
- Employee administrative status changes.
- Approved break-record corrections, if supported.
- Sensitive exports or access events where required.

---

# 14. Design system and UI requirements

The uploaded `breakroom_design_system.md` is the canonical visual specification. Do not replace its tokens with an unrelated palette.

## 14.1 Brand direction

Inspired by Same Room, without copying its logo, content, or exact layouts.

Personality:
- Social.
- Friendly.
- Energetic.
- Modern.
- Approachable.
- Organized.
- Human.
- Trustworthy.

Avoid:
- Generic corporate HR dashboard appearance.
- Excessive gradients.
- Childish illustrations.
- Generic purple AI-SaaS aesthetics.
- Excessive glassmorphism.
- Dense tables on employee mobile screens.
- Surveillance or employee-scoring visual language.

## 14.2 Exact color tokens

Use the following tokens from the design-system file as the initial implementation source of truth.

### Light theme

```yaml
colors:
  light:
    primary: "#B51D04"
    on-primary: "#FFFFFF"
    primary-container: "#D9381E"
    on-primary-container: "#FFFCFF"
    secondary: "#795900"
    on-secondary: "#FFFFFF"
    secondary-container: "#FEBF14"
    on-secondary-container: "#6D4F00"
    tertiary: "#8D464A"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#AB5E62"
    on-tertiary-container: "#FFFBFF"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD5"
    on-error-container: "#930009"
    background: "#FFF8F5"
    on-background: "#211A16"
    surface: "#FFF8F5"
    surface-dim: "#E5D7D0"
    surface-bright: "#FFF8F5"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#FFF1E9"
    surface-container: "#FAEBE3"
    surface-container-high: "#F4E5DE"
    surface-container-highest: "#EEE0D8"
    on-surface: "#211A16"
    surface-variant: "#FFDAD3"
    on-surface-variant: "#5B403B"
    outline: "#907069"
    outline-variant: "#E4BEB6"
    inverse-surface: "#372F2A"
    inverse-on-surface: "#FCEEE6"
    inverse-primary: "#FFB4A6"
    warning: "#904D00"
    on-warning: "#FFFFFF"
    warning-container: "#FFDCC3"
    on-warning-container: "#2F1500"
    success: "#006D3F"
    on-success: "#FFFFFF"
    success-container: "#95F7B9"
    on-success-container: "#002110"
```

### Dark theme

```yaml
colors:
  dark:
    primary: "#FFB4A6"
    on-primary: "#660900"
    primary-container: "#D9381E"
    on-primary-container: "#FFFCFF"
    secondary: "#FFD889"
    on-secondary: "#402D00"
    secondary-container: "#F5B700"
    on-secondary-container: "#664A00"
    tertiary: "#FFB3B5"
    on-tertiary: "#571C21"
    tertiary-container: "#AB5E62"
    on-tertiary-container: "#FFFBFF"
    error: "#FFB4AB"
    on-error: "#690004"
    error-container: "#930009"
    on-error-container: "#FFDAD5"
    background: "#18120E"
    on-background: "#EEE0D8"
    surface: "#18120E"
    surface-dim: "#18120E"
    surface-bright: "#403832"
    surface-container-lowest: "#130D09"
    surface-container-low: "#211A16"
    surface-container: "#251E1A"
    surface-container-high: "#302824"
    surface-container-highest: "#3B332E"
    on-surface: "#EEE0D8"
    surface-variant: "#5B403B"
    on-surface-variant: "#E4BEB6"
    outline: "#AB8982"
    outline-variant: "#5B403B"
    inverse-surface: "#EEE0D8"
    inverse-on-surface: "#372F2A"
    inverse-primary: "#B82007"
    warning: "#FFB77D"
    on-warning: "#4D2600"
    warning-container: "#6E3900"
    on-warning-container: "#FFDCC3"
    success: "#79DA9F"
    on-success: "#00391F"
    success-container: "#00522F"
    on-success-container: "#95F7B9"
```

Check actual rendered contrast for text and controls; tokens do not remove the need for accessibility validation.

## 14.3 Typography tokens

Use the font families specified by the design system, with sensible fallbacks:

- Display/headline: Jost.
- Interface/body: Instrument Sans.
- Timer/monospaced numeric: Spline Sans Mono.

```yaml
typography:
  display-lg:
    fontFamily: "Jost"
    fontSize: 44px
    fontWeight: 700
    lineHeight: 48px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Jost"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Jost"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.4px
  headline-lg-mobile:
    fontFamily: "Jost"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Jost"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
    letterSpacing: -0.2px
  headline-sm:
    fontFamily: "Jost"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Instrument Sans"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0.1px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.25px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 11px
    fontWeight: 600
    lineHeight: 14px
    letterSpacing: 0.4px
  mono-timer:
    fontFamily: "Spline Sans Mono"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.5px
    fontFeature: "tnum"
  mono-timer-mobile:
    fontFamily: "Spline Sans Mono"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
    fontFeature: "tnum"
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
    fontFeature: "tnum"
```

## 14.4 Spacing, radius, and motion

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 20px

rounded:
  sm: 6px
  DEFAULT: 12px
  md: 16px
  lg: 20px
  xl: 28px
  full: 9999px

motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## 14.5 Component inventory

Implement reusable components for:

- Mobile bottom navigation.
- Desktop sidebar.
- Top navigation.
- Breadcrumbs.
- Page headers.
- Primary, secondary, outlined, text, icon, and destructive buttons.
- Numeric and dot badges.
- Break summary, active break, upcoming break, circle, employee, notification, activity, and KPI cards.
- Countdown timer.
- Circular progress.
- Daily allowance progress.
- Break slot and time selector.
- Warning and overtime indicators.
- Break history item.
- Avatar and avatar group.
- Circle member card.
- Chat bubble and message composer.
- Reaction.
- Food suggestion.
- Poll and poll result.
- Group order summary.
- Availability indicator.
- Toast and alert.
- Modal, bottom sheet, confirmation dialog.
- Empty state, loading skeleton, error state, offline indicator.
- Charts, tables, filters, search, and pagination.

The design-system file also references canonical HTML sticker-sheet files:
- `components/badge.html`
- `components/button.html`
- `components/card.html`
- `components/input-field.html`
- `components/typography.html`

Read those files before implementing or restyling the corresponding components if they exist in the provided design-system package. Do not assume the component files are present in the application repository; verify their actual location.

## 14.6 Responsive breakpoints and interaction

Employee:
- Mobile target: 360–430px.
- Tablet: 768–1024px.
- Desktop: 1280px and above.

Administration:
- Desktop baseline: 1440px.
- Laptop: 1280px.
- Tablet/mobile: simplified responsive layout.

Requirements:
- Mobile screens must be intentionally designed, not compressed desktop layouts.
- Respect safe areas.
- Use touch targets of at least 44×44 CSS pixels where practical.
- Use visible focus states.
- Support keyboard operation for applicable controls.
- Support reduced-motion preferences.
- Do not communicate state by color alone.
- Maintain readable contrast and text resizing.

---

# 15. Required user journeys

Implement and test the following journeys end to end.

## Journey A — Personal employee onboarding

1. User registers.
2. User verifies email if required by the chosen auth flow.
3. User completes welcome onboarding.
4. User chooses to continue without an organization.
5. User completes work/personal setup.
6. User configures personal break settings.
7. User reaches Home and sees the effective allowance.

## Journey B — Organization employee onboarding

1. User receives an organization invitation.
2. User opens the invitation.
3. User authenticates or creates an account.
4. User accepts the invitation.
5. Backend creates/activates organization membership.
6. User sees organization/work information and effective break policy.
7. User reaches Home.

## Journey C — Plan breaks

1. Employee opens Breaks.
2. Employee views allowance and existing slots.
3. Employee adds a slot.
4. Client validates basic input.
5. Server validates effective policy and conflicts.
6. Slot is persisted.
7. Planner and Home reflect the updated plan.

## Journey D — Start and end a break

1. Employee selects Start Break.
2. Backend validates and creates an authoritative session.
3. Client displays timer based on returned server timestamp.
4. Timer reaches warning threshold.
5. Client displays warning and notification is emitted once, if enabled.
6. Planned duration is exceeded.
7. Client displays overtime without incorrectly marking daily allowance exceeded.
8. Employee ends break.
9. Backend records end timestamp and actual duration.
10. Daily usage, remaining allowance, history, and Home update.

## Journey E — Recover an active break after closing the app

1. Employee starts a break.
2. Employee closes or backgrounds the app.
3. Time passes.
4. Employee reopens the app.
5. Client fetches authoritative active session.
6. Timer displays correct elapsed/remaining time.
7. No duplicate session is created.

## Journey F — Discover and join a community

1. Employee opens Circles.
2. Employee opens Discover.
3. Employee views eligible company circles/communities.
4. Employee joins or requests to join based on visibility rules.
5. Backend updates membership/request state.
6. Authorized circle content becomes available only after membership is valid.

## Journey G — Coordinate food in a circle

1. Member opens a circle chat.
2. Member suggests a food option.
3. Member creates a poll with options.
4. Other members vote.
5. Backend validates votes and computes results.
6. Poll is finalized according to its rules.
7. Members prepare a group order summary.
8. Summary displays selections and known totals without claiming that an order/payment exists.

## Journey H — Company policy administration

1. Admin signs in.
2. Admin opens Scheduling → Break Policies.
3. Admin creates or edits a policy.
4. Backend validates policy fields and admin permission.
5. Change is saved and audited.
6. Admin assigns policy to an approved scope.
7. Employee's effective policy is recalculated according to documented precedence.
8. Employee UI displays the effective allowance and applicable constraints.

## Journey I — Admin people management

1. Admin opens People.
2. Admin searches/filters employees.
3. Admin opens an employee record.
4. Backend verifies organization scope and permission.
5. Admin performs an allowed action.
6. Important changes are audited.

## Journey J — Notification deep link

1. An event occurs.
2. Notification is created for eligible recipients.
3. Recipient opens notification.
4. Backend revalidates access to the target entity.
5. App navigates to the target if access remains valid; otherwise it shows a safe unavailable state.

---

# 16. Notification event matrix

| Event | Potential recipient | Trigger | Required behavior |
|---|---|---|---|
| Break started | Employee | Server confirms session start | Update relevant session state; avoid unnecessary self-notification unless configured |
| Break warning | Employee | Session reaches warning threshold | At most one event per session/threshold |
| Break overtime | Employee | Planned duration exceeded | Distinguish from daily allowance exceeded |
| Daily allowance exceeded | Employee | Accumulated actual usage exceeds effective allowance | Separate event/state from session overtime |
| Break completed | Employee | Server confirms end | Refresh usage/history |
| New circle message | Eligible circle members | Message persisted | Respect mute/preferences and sender exclusion rules |
| Circle invitation | Invitee | Invitation created | Deep link to invitation |
| Join request | Circle owner/admin | Request created | Only authorized circle managers receive it |
| Join request decision | Requester | Decision persisted | Update membership state |
| Food suggestion | Circle members | Suggestion persisted | Link to circle/suggestion |
| Poll result/finalized | Eligible circle members | Poll finalized | Link to poll results |
| Group break scheduled/updated | Eligible circle members | Schedule persisted/changed | Link to relevant plan |
| Group order summary updated | Circle members, if enabled | Summary changed | Optional event; do not imply merchant order |

Deduplication and recipient rules must be implemented server-side.

---

# 17. State and error handling

Every major screen must account for relevant states.

Global:
- Initial loading.
- Empty.
- Error.
- Offline.
- Reconnecting.
- Permission denied.
- Session expired.
- Stale data.
- Successful action feedback.

Break-specific:
- Idle.
- Scheduled.
- Running.
- Warning.
- Overtime.
- Daily allowance exceeded.
- Completed.
- Concurrent session conflict.
- Start failed.
- End failed.
- Policy changed.
- Network lost during an operation.

Social-specific:
- No circles.
- No discoverable circles.
- Pending invitation.
- Pending join request.
- Request rejected/expired.
- Not a member.
- Message sending.
- Message sent.
- Message failed/retry.
- Poll has no votes.
- Poll active.
- Poll finalized.
- No availability shared.
- Circle unavailable/deleted.

Admin-specific:
- No employees.
- No invitations.
- No policy.
- Policy assignment conflict.
- Insufficient permission.
- No analytics data for selected range.
- Export unavailable/failed.

Errors must be actionable and must not expose stack traces, internal IDs unnecessarily, or sensitive data.

---

# 18. Non-functional requirements

## 18.1 Reliability and correctness

- Break session timestamps and duration calculations must be server-authoritative.
- Start/end actions must be safe against duplicate submissions.
- Data changes must be transactional where needed.
- Reconnection must reconcile state rather than blindly replaying stale client assumptions.
- Historical records must remain explainable after policy changes.
- No UI may claim success before server confirmation for authoritative operations.

## 18.2 Performance

Set measurable targets after selecting the stack and deployment environment. At minimum:
- Avoid unnecessary client bundles and large dependencies.
- Paginate messages, notifications, employee lists, and history.
- Load noncritical screens and heavy analytics on demand.
- Optimize images and avatars.
- Avoid polling at excessively frequent intervals.
- Use real-time transport only where it materially improves user experience.
- Profile the active timer and chat experience on representative mobile devices.

**TBD:** Formal performance budgets, target concurrency, expected organization size, and service-level objectives.

## 18.3 Accessibility

Target WCAG 2.2 AA principles:
- Accessible contrast.
- Semantic structure.
- Keyboard access.
- Visible focus.
- Accessible labels and validation.
- Minimum practical touch target of 44×44 CSS pixels.
- No color-only state communication.
- Reduced motion.
- Text resizing.
- Screen-reader-friendly timer and status announcements without excessive repeated announcements.

## 18.4 Maintainability

- Use clear domain boundaries.
- Keep policy resolution and time accounting in backend services, not duplicated across UI components.
- Use typed contracts where supported by the stack.
- Keep reusable UI components consistent.
- Document environment variables and deployment configuration.
- Add database migrations.
- Add tests for critical domain logic.
- Avoid hard-coded demo data in production flows.
- Avoid unnecessary abstraction and premature microservices.

## 18.5 Compatibility

- Support current major mobile and desktop browsers selected for release.
- Gracefully degrade push notifications and PWA capabilities where unsupported.
- Do not make background execution assumptions that browsers cannot guarantee.

**TBD:** Exact browser/device support matrix.

---

# 19. Analytics definitions and measurement

Do not invent metric definitions. Each displayed metric must have a documented formula, date range, timezone, and data scope.

Potential MVP metrics:
- Total employees.
- Employees currently on break.
- Number of active sessions.
- Total break time in selected period.
- Average break duration.
- Break usage by department.
- Break usage by shift.
- Planned versus actual duration.
- Allowance-exceeded event count.

Before exposing any metric:
1. Define its numerator and denominator.
2. Define the date/workday boundary and timezone.
3. Define how incomplete sessions are handled.
4. Define how policy changes affect grouping.
5. Confirm whether the viewer is authorized to see the aggregation.
6. Avoid comparisons that imply employee quality or productivity.

**TBD:** Final metric definitions and retention periods.

---

# 20. Acceptance criteria and release gates

The MVP is not complete merely because the screens render.

## 20.1 Identity and access

- [ ] A user can register/sign in through the selected authentication flow.
- [ ] Personal users can use break tracking without an organization.
- [ ] An invited user can join the correct organization.
- [ ] Server-side authorization blocks unauthorized organization and circle access.
- [ ] Role and membership changes are persisted and reflected correctly.

## 20.2 Break management

- [ ] Effective allowance is computed from the applicable settings/policy.
- [ ] Employee can view allowance and remaining time.
- [ ] Employee can create/edit/delete valid break slots.
- [ ] Invalid plans are rejected by the server.
- [ ] Employee can start a break and receives a server-authoritative start timestamp.
- [ ] Duplicate start requests do not create multiple active sessions.
- [ ] Active timer remains correct after refresh, app closure, and reopening.
- [ ] Warning and overtime are distinguished.
- [ ] Session overtime is not incorrectly treated as daily allowance exceeded.
- [ ] Employee can end a break.
- [ ] Actual duration and daily usage are calculated consistently.
- [ ] Break history reflects persisted sessions.
- [ ] Network failures do not create false successful states.

## 20.3 Social coordination

- [ ] User can view eligible circles.
- [ ] User can create/join/request to join according to configured rules.
- [ ] Non-members cannot read private circle content.
- [ ] Availability is visible only to its selected audience.
- [ ] Members can exchange messages.
- [ ] Message failures and reconnect behavior are handled.
- [ ] Members can create food suggestions and polls.
- [ ] Voting rules are enforced by the server.
- [ ] Poll results reflect persisted votes.
- [ ] Group order summary displays only known information and does not claim payment/order placement.

## 20.4 Notifications

- [ ] Supported events create notifications for eligible recipients.
- [ ] Duplicate event delivery does not create duplicate notifications.
- [ ] Read/unread state persists.
- [ ] Deep links revalidate access.
- [ ] User preferences are respected.
- [ ] In-app notifications remain available if push is unavailable or denied.

## 20.5 Administration

- [ ] Authorized admin can manage organization people and invitations.
- [ ] Authorized admin can configure and assign supported break policies.
- [ ] Unauthorized users cannot change policies or organization settings.
- [ ] Important administrative changes are audited.
- [ ] Overview and analytics use documented formulas and authorized data.
- [ ] Individual-level information is not exposed by default in aggregate dashboards.

## 20.6 UI and platform

- [ ] Employee app works at 360–430px widths.
- [ ] Tablet and desktop layouts are usable.
- [ ] Admin portal is usable at 1280–1440px widths.
- [ ] Light and dark themes are implemented.
- [ ] Design tokens match the supplied design system.
- [ ] Loading, empty, error, offline, and reconnecting states exist.
- [ ] Keyboard and screen-reader behavior is tested for key workflows.
- [ ] PWA installation and update behavior are tested on supported browsers.

## 20.7 Security and operations

- [ ] Secrets are not committed or exposed to clients.
- [ ] Organization and circle access controls are tested.
- [ ] Sensitive operations are rate-limited where appropriate.
- [ ] Logs do not leak credentials or unnecessary personal data.
- [ ] Database migrations and backup/recovery approach are documented.
- [ ] Error monitoring and operational logging are configured.
- [ ] Deployment and rollback steps are documented.

---

# 21. Testing strategy

## 21.1 Unit tests

Prioritize:
- Allowance calculation.
- Policy resolution.
- Break-slot validation.
- Timezone/workday boundary logic.
- Session elapsed/remaining calculations.
- Warning threshold.
- Overtime detection.
- Daily allowance exceeded calculation.
- Poll voting rules.
- Notification deduplication.
- Permission checks.

## 21.2 Integration tests

Test:
- Authentication and organization membership.
- Invitation acceptance.
- Policy assignment and effective policy retrieval.
- Break start/end persistence.
- Concurrent start/end requests.
- Circle membership and message authorization.
- Poll creation/voting/finalization.
- Notification creation and read state.
- Admin actions and audit records.

## 21.3 End-to-end tests

Cover the journeys in Section 15 on representative viewport sizes.

## 21.4 Failure and concurrency tests

Test:
- Network loss during start/end.
- Double-click or retried start/end.
- Two devices attempting to start a break.
- Policy change while a user has an open app.
- User removed from a circle while viewing it.
- Invitation accepted after expiry.
- Duplicate real-time events.
- Poll vote submitted more than once.
- App reopened after long suspension.

---

# 22. Product decisions still required

These are intentionally not guessed. Keep them visible in project documentation and request confirmation before finalizing affected behavior.

## Break policy and time accounting

1. Does the daily allowance reset by calendar day, workday, or shift?
2. What timezone defines the workday?
3. Does unused allowance expire or carry over?
4. What is the policy precedence across organization, department, team, shift, and individual?
5. What is the canonical break-slot model: start plus duration, or start/end?
6. Are overlapping slots permitted?
7. Are unscheduled breaks allowed for all users or configurable by policy?
8. Can there be more than one active session per employee? Recommended baseline: no.
9. Does an early-ended break consume actual elapsed time? Recommended baseline: yes.
10. What warning threshold should be used, and is it configurable?
11. Are grace periods or penalties part of the product? If so, define them explicitly. No automatic penalty action is in MVP.
12. Can a user/admin correct a recorded break? What approval and audit workflow applies?
13. What happens when policy changes during a planned or active break?

## Organization and roles

14. What exact organization roles are required?
15. Can managers see individual break records? Under what permission and purpose?
16. Who can create company circles?
17. What are employee deactivation/offboarding rules?
18. Can one user belong to multiple organizations?

## Circles and community

19. Are communities public, discoverable to signed-in users, private, or invitation-only?
20. Who can create company circles and communities?
21. What are circle ownership and transfer rules?
22. Are there member limits?
23. What availability states exist, how long do they last, and who can see them?
24. Can messages be edited/deleted?
25. Are attachments, direct messages, moderation, reporting, and message search required?
26. Are polls single-choice or multiple-choice?
27. Can a vote be changed?
28. Are polls anonymous?
29. How are ties handled and who can close a poll?
30. Who can create and confirm a group order summary?

## Notifications and platform

31. Which notification categories are user-configurable?
32. Are email notifications required?
33. What quiet hours and retention rules apply?
34. Which data should be cached offline?
35. Can messages be queued offline?
36. What browser/device support is mandatory?

## Company analytics and commercial features

37. What exact analytics formulas and retention periods are required?
38. Which exports are needed?
39. Is billing part of the first release or only a future screen?
40. Is organization verification manual or automated?
41. Are food/restaurant integrations explicitly deferred until after MVP? This PRD assumes yes.

## Technical and deployment decisions

42. What frontend/backend/database stack is already selected?
43. What hosting/deployment environment is available?
44. What authentication provider or approach is selected?
45. What real-time transport is selected?
46. What expected user count, organization count, and concurrent usage should the system support?
47. What backup, recovery, and data-retention requirements apply?

---

# 23. Implementation guidance for the coding agent

Before writing feature code:

1. Inspect the complete repository and report its current structure, framework, package manager, database, authentication, deployment configuration, and existing functionality.
2. Inspect `breakroom_design_system.md` and any available `components/*.html` assets.
3. Identify what already exists versus what is missing.
4. Propose an implementation plan mapped to the phases in Section 2.
5. Identify product decisions from Section 22 that block implementation.
6. Do not ask the user to reconfirm decisions already made in this PRD or design-system file.
7. Do not generate an entirely new stack without explaining why the existing stack cannot support the requirements.
8. Establish database migrations, typed domain models/contracts, environment configuration, and test infrastructure before building large feature surfaces.
9. Implement the critical domain services before polishing all screens:
   - Authentication/authorization.
   - Organization membership.
   - Effective policy resolution.
   - Allowance calculation.
   - Break session lifecycle.
   - Circle membership and privacy.
   - Message/poll persistence.
   - Notification event processing.
10. Build the UI against real service contracts. Temporary fixtures may be used during development, but label them clearly and never ship them as production behavior.
11. Keep a progress checklist in the repository and update it as features are completed.
12. At the end of each phase, report:
   - Files/modules created or changed.
   - Database changes.
   - Features completed.
   - Tests executed and results.
   - Known limitations.
   - Decisions still required.
   - Exact commands to run the project.

### Suggested repository documentation

Maintain:
- `README.md` — setup and operation.
- `docs/PRD.md` — this document.
- `docs/ARCHITECTURE.md` — actual architecture decisions.
- `docs/DATA_MODEL.md` — implemented schema and relationships.
- `docs/API.md` — endpoint/event contracts.
- `docs/DECISIONS.md` — approved decisions and unresolved TBDs.
- `docs/IMPLEMENTATION_PLAN.md` — phase checklist and progress.
- `docs/SECURITY.md` — access model, secrets, privacy, and operational security.

These are documentation recommendations, not a requirement to restructure an existing repository unnecessarily.

---

# 24. Definition of done

A feature is done only when:

- Its user-facing flow is implemented.
- Its backend behavior and persistence are implemented where required.
- Input validation exists on the server.
- Authorization and privacy rules are enforced.
- Loading, empty, error, and relevant edge states are implemented.
- Tests cover critical logic and permissions.
- UI follows the supplied design system and responsive rules.
- Accessibility has been considered and key interactions tested.
- Documentation is updated.
- No fake success state, hard-coded production data, or unapproved business rule remains.

A visually complete screen with nonfunctional controls is not a completed feature.

---

# 25. Final product direction

Breakroom should combine:

- The bold, warm, community-first identity inspired by Same Room.
- The usability of a polished modern productivity application.
- The simplicity of a mobile social app.
- The clarity and reliability of a professional employee management platform.

The application must be distinctive and enjoyable without sacrificing accuracy, privacy, or usability.

The employee should always understand:
- How much break allowance is available.
- What has been planned.
- Whether a break is active.
- How much time has elapsed.
- Whether the planned duration or daily allowance has been exceeded.
- Who can see their social availability.
- What has actually happened versus what is still pending.

The administrator should always understand:
- Which organization and policy they are managing.
- Which employees or groups a policy affects.
- What data an analytics metric represents.
- Which actions they are authorized to perform.
- Which changes have been recorded in the audit trail.

**Build the reliable break-management foundation and social coordination MVP first. Keep future commerce, promotions, payments, and advanced analytics out of the initial release unless explicitly approved.**
