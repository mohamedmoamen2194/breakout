---
name: "Breakroom"
description: "Warm, community-first design system for an employee break management and social coordination platform inspired by Same Room."
---

Google Stitch Prompt — Employee Break & Social Coordination Platform
1. Project overview
Design a complete, modern, responsive employee break management and social coordination application.
The product combines two experiences:


Break Management: Employees can manage their daily break allowance, plan break slots, start and end breaks, monitor remaining time, and understand their break usage.

Social Coordination: Employees can connect with colleagues and communities, create social circles, coordinate shared breaks, chat, suggest food, vote in polls, and organize group orders.
The application should feel like a social product rather than traditional HR software or an employee surveillance dashboard.
The working product concept is a friendly, community-oriented platform where employees can manage their time and enjoy their breaks together.
2. Visual reference — Same Room
Use https://sameroom.org/ as the primary visual and brand inspiration.
Study its visual identity and translate its design language into a functional SaaS/PWA product.
Important characteristics to capture:


Warm, energetic orange-red and yellow color combinations.

Bold, oversized, expressive typography.

Strong typographic hierarchy.

Editorial layouts with generous spacing.

High-contrast buttons.

Confident borders and visual accents.

A human, welcoming, community-first personality.

A sense of belonging, connection, and shared experiences.

Social storytelling and community-oriented visual elements.
Do not reproduce the Same Room website, its logo, copy, or exact layouts. Do not make this application look like a landing page.
Instead, create an original product identity inspired by its visual language.
The result should feel like a real, polished digital product that combines the visual confidence of Same Room with the usability and consistency of a high-quality modern SaaS application.
3. Product identity and personality
The visual identity should communicate:


Social.

Friendly.

Energetic.

Modern.

Approachable.

Organized.

Human.

Trustworthy.
Avoid:


Generic corporate HR dashboards.

Excessive gradients.

Overly playful childish illustrations.

Generic purple AI SaaS aesthetics.

Excessive glassmorphism.

Dense enterprise tables on employee mobile screens.

A surveillance or employee-scoring visual language.
The interface should make employees feel that the product belongs to them, not that it exists to monitor them.
4. Design system
Create a complete reusable design system before designing individual screens.
Color palette
Derive the brand palette from the Same Room reference.
Suggested starting direction:


Primary: Warm orange-red.

Secondary: Bright warm yellow.

Dark accent: Deep burgundy or dark brown.

Background: Warm off-white or light cream.

Surface: White or subtle warm neutral.

Text: Deep charcoal or near-black.

Secondary text: Muted warm grey.
Use the palette thoughtfully:


Orange-red for brand identity and important social highlights.

Yellow for primary actions and attention-grabbing elements.

Dark burgundy for strong contrast and selected elements.

Neutral surfaces for reading, planning, analytics, and timer interfaces.
Do not use saturated orange and yellow everywhere. Preserve visual hierarchy and comfortable readability.
Create a complete dark theme with carefully adapted background, surface, text, border, and accent colors. Do not simply invert the light theme.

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
Typography
Use a distinctive, bold display font inspired by Same Room's expressive headlines.
Pair it with a highly readable modern sans-serif for interface text.
Establish styles for:


Display headings.

Page headings.

Section headings.

Card headings.

Body text.

Secondary text.

Labels.

Buttons.

Numeric values.

Timer displays.
Timer numerals must use tabular figures so that countdown numbers do not shift horizontally.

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
Layout and spacing
Use a consistent spacing scale based on 4px increments.
Use:


Consistent page margins.

Clear content hierarchy.

Generous whitespace.

Consistent card padding.

Rounded cards with a controlled radius.

Clearly defined borders.

Consistent icon sizing.

Reusable responsive layouts.
Avoid making every component a card. Use spacing and typography to establish hierarchy.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 20px
```

```yaml
rounded:
  sm: 6px
  DEFAULT: 12px
  md: 16px
  lg: 20px
  xl: 28px
  full: 9999px
```

```yaml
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
Component library
Create reusable components for:
Navigation:


Mobile bottom navigation.

Desktop sidebar.

Top navigation.

Breadcrumbs.

Page headers.
Actions:


Primary button.

Secondary button.

Outlined button.

Text button.

Icon button.

Destructive button.
Cards:


Break summary.

Active break.

Upcoming break.

Circle.

Employee profile.

Notification.

Activity.

KPI/statistics.
Break management:


Countdown timer.

Circular progress indicator.

Daily allowance progress.

Break slot.

Time selector.

Warning indicator.

Overtime indicator.

Break history item.
Social:


Avatar.

Avatar group.

Circle member card.

Chat bubble.

Message composer.

Reaction.

Food suggestion.

Poll.

Poll result.

Group order summary.

Availability indicator.
Feedback:


Toast.

Alert.

Modal.

Bottom sheet.

Confirmation dialog.

Empty state.

Loading skeleton.

Error state.

Offline indicator.
Data:


KPI cards.

Charts.

Tables.

Filters.

Search.

Pagination.
All components must have consistent variants and states.
5. Application architecture
The product has two distinct interfaces.
A. Employee application
Mobile-first responsive Progressive Web App.
Primary navigation contains five tabs:


Home

Breaks

Circles

Activity

Profile
Use a bottom navigation bar on mobile.
On larger screens, adapt the navigation without changing the information architecture.
B. Company administration dashboard
Desktop-first interface for company administrators and authorized managers.
Use a persistent left sidebar and a structured dashboard layout.
The employee experience should be social and approachable. The company experience should be professional, clear, and data-oriented while maintaining the same brand identity.
6. Employee application screens
Design the following screens as one connected application.
6.1 Authentication and onboarding
Create:


Login.

Registration.

Email verification.

Welcome onboarding.

Join organization.

Work setup.
The onboarding should explain the value of the application without overwhelming the user.
Employees who do not belong to a company should still be able to use personal break tracking.
If an employee belongs to a company, company-assigned policies should be respected and displayed clearly.
6.2 Home dashboard
This is the main employee screen.
Prioritize the following information:


Welcome message.

Current date.

Remaining daily break allowance.

Total allowance.

Break usage progress.

Start Break primary action.

Upcoming planned breaks.

Active break indicator, if applicable.

Recent circle activity.

New messages or notifications.

Quick access to social circles.
The main action should be immediately recognizable.
Use a visually distinctive break summary component, but keep the information easy to understand.
6.3 Break management
Create:


Break overview.

Break planner.

Add/edit break slot.

Active break.

Break history.

Break details.

Break insights.
Break planner
Employees have a flexible daily break allowance.
They can split their available allowance into different break slots.
Design a visual timeline or schedule that makes it easy to:


View planned breaks.

Add a new slot.

Edit a slot.

Delete a slot.

Understand remaining available time.
Do not allow planning beyond the applicable daily allowance or company policy.
Active break screen
This is one of the most important screens.
It should contain:


Large, highly readable countdown timer.

Break start time.

Planned break duration.

Remaining daily allowance.

End Break button.

Progress indicator.

Optional social action to find colleagues who are available.
Design the following states:


Normal running break.

Break approaching its end.

Planned duration exceeded.

Daily allowance exceeded.

Break completed.

Connection temporarily unavailable.
Use clear visual differences between warning and overtime states.
Important distinction: exceeding an individual planned break duration does not automatically mean that the employee has exceeded their total daily allowance.
The timer should remain consistent when the employee closes and reopens the application. Its underlying time must be synchronized with the server.
6.4 Social circles
The Circles experience is a core product feature.
Create:


Circles overview.

Discover circles.

Create circle.

Circle details.

Circle chat.

Circle availability.

Food polls.

Group order summary.

Circle members.

Join requests and invitations.
Support two types of circles:


Company circles: Colleagues belonging to the same organization.

Communities: Social circles that can include people from different companies.
Circles overview
Show:


User's existing circles.

Recent conversations.

Active members.

Upcoming group breaks.

Pending invitations.

Discover communities action.
Use friendly cards, avatars, and social activity indicators.
Circle details
Show:


Circle name and description.

Members.

Current availability.

Recent activity.

Group break plans.

Food polls.

Chat entry point.
Circle chat
Create a polished, modern messaging interface.
Include:


Message bubbles.

Member avatars.

Timestamps.

Message composer.

Reactions.

Food suggestions.

Poll previews.

Group break announcements.

Unread message divider.
The chat should feel lightweight and social, not like a corporate communication tool.
Food polls
Allow members to:


Suggest food options.

Vote on suggestions.

See voting progress.

View the winning option.

See who has voted, where appropriate.
Group order summary
Create a shared summary of food choices.
Include:


Food options.

Member selections.

Quantities.

Estimated group total when available.

Confirmation status.
For the MVP, this is an organizational summary, not a payment or delivery system.
6.5 Activity and notifications
Create:


Notification center.

Activity feed.

Notification preferences.
Notifications may include:


New messages.

Circle invitations.

Join requests.

Food suggestions.

Poll results.

Group break schedules.

Break timer warnings.

Break completion.

Break allowance exceeded.
Use clear unread states, meaningful icons, timestamps, and direct navigation to the relevant content.
6.6 Profile and settings
Create:


My profile.

Work information.

Account settings.

Privacy and security.

App preferences.

Help and support.
Include:


Personal information.

Organization and department.

Work schedule where applicable.

Break preferences.

Theme selection.

Notification preferences.

Privacy controls.

Account security.
Employees should have control over whether their availability is shared with others.
7. Company administration dashboard
Design a separate desktop-first administrative experience.
Use a professional layout with:


Left sidebar.

Top bar.

Page title.

Breadcrumbs.

Main content area.

Consistent data visualizations.
Navigation:


Overview.

People.

Scheduling.

Analytics.

Administration.

Billing.
7.1 Company onboarding
Create:


Admin login.

Company registration.

Company verification.

Organization setup.

Initial workspace.

Invite employees.
7.2 Overview dashboard
Display:


Total employees.

Employees currently on break.

Active break sessions.

Break usage overview.

Department-level aggregated statistics.

Shift-level activity.

Recent administrative activity.
Use clean KPI cards and readable charts.
Do not make individual employee performance rankings the central focus.
7.3 People management
Create:


Employee directory.

Employee details.

Departments.

Teams.

Invitations.
Include search, filters, employee status, department, and role.
7.4 Scheduling and policies
Create:


Shift management.

Break policies.

Policy assignment.
Allow administrators to configure:


Daily break allowances.

Break rules.

Applicable schedules.

Department-specific policies.

Employee policy assignments.
Make policy settings clear and easy to understand.
7.5 Analytics
Create:


Break analytics.

Department analytics.

Shift analytics.

Compliance overview.

Reports and exports.

Trends and insights.
Prioritize aggregated operational insights and readable charts.
7.6 Administration
Create:


Organization profile.

Workspace settings.

Notification configuration.

Security settings.

Roles and permissions.

Audit logs.

Subscription and billing.
8. Interaction and prototype requirements
Create a connected clickable prototype.
Prioritize these flows:
Flow 1 — Starting a break
Home → Start Break → Active Break → Warning → End Break → Updated Home.
Flow 2 — Planning breaks
Breaks → Break Planner → Add Break Slot → Save → Updated Planner.
Flow 3 — Social coordination
Circles → Discover → Join or Request to Join → Circle Details → Chat.
Flow 4 — Food coordination
Circle Chat → Suggest Food → Create Poll → Vote → Results → Group Order Summary.
Flow 5 — Notifications
Notification Center → Select Notification → Navigate to the relevant conversation, poll, invitation, or break.
Flow 6 — Company administration
Admin Overview → People → Employee Details.
Admin Overview → Scheduling → Break Policies → Policy Assignment.
Admin Overview → Analytics → Department Analytics.
Include working visual interactions for:


Navigation.

Buttons.

Tabs.

Theme switching.

Modals.

Bottom sheets.

Forms.

Poll voting.

Expandable sections.

Filters.

Search.

Timer controls.
The prototype should demonstrate the primary user journeys, not just static screens.
9. Responsive design
Employee experience:


Primary target: 360–430px mobile.

Tablet: 768–1024px.

Desktop: 1280px and above.
Company administration:


Primary target: 1440px desktop.

Laptop: 1280px.

Tablet and mobile: simplified responsive layout.
Mobile screens must feel deliberately designed for mobile, not desktop screens compressed into a smaller viewport.
Pay attention to:


Touch target sizes.

Safe areas.

Bottom navigation.

Bottom sheets.

Scrolling behavior.

Readable typography.

Responsive card layouts.
10. Light and dark themes
Create both light and dark versions of the design system.
Both themes must preserve:


Brand identity.

Contrast.

Hierarchy.

Readability.

Semantic color meaning.

Consistent component behavior.
Dark mode should feel intentionally designed, not like a simple color inversion.
11. States and edge cases
Design important states, not only ideal scenarios.
Include:


Loading.

Empty states.

Error states.

Offline states.

Reconnecting.

No circles yet.

No upcoming breaks.

No notifications.

Pending invitation.

Join request submitted.

Poll with no votes.

Poll finalized.

Break warning.

Break overtime.

Completed break.
Use realistic placeholder information and believable sample content.
12. Accessibility and usability
Follow WCAG 2.2 AA principles.
Include:


Accessible color contrast.

Clear text hierarchy.

Large touch targets.

Visible focus states.

Clear form labels.

Meaningful icons.

No color-only communication.

Reduced-motion consideration.

Keyboard accessibility where applicable.
13. Future extensibility
The product may eventually support:


Food and beverage promotions.

Restaurant and café partnerships.

Food discovery.

Group ordering.

Ordering integrations.
Do not clutter the MVP with these features.
Keep the design system flexible enough to introduce them later without redesigning the entire application.
14. Expected design output
Create a cohesive multi-screen product design, not a collection of unrelated mockups.
Work in this order:


Establish the brand direction inspired by Same Room.

Define the design tokens and visual system.

Build the reusable component library.

Design the employee mobile navigation and application shell.

Design the employee home dashboard.

Design break management and the active timer.

Design Circles and social coordination.

Design the company administration dashboard.

Create light and dark themes.

Connect the primary interactions into a clickable prototype.
Prioritize high-fidelity screens, visual consistency, usability, and a strong social identity.
Final creative direction
Imagine a product that combines:


The bold, warm, community-first identity of Same Room.

The usability of a polished modern productivity application.

The simplicity of a well-designed mobile social app.

The clarity and reliability of a professional employee management platform.
The product should feel distinctive, memorable, and genuinely enjoyable to use.
Do not sacrifice usability for visual decoration. Every screen should have a clear purpose, a clear hierarchy, and an obvious primary action.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
