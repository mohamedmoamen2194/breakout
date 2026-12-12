import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const DEMO_PASSWORD = "breakroom123";
const now = new Date();
const startOfDay = new Date(now);
startOfDay.setUTCHours(0, 0, 0, 0);

function minutesFromNow(minutes: number) {
  return new Date(now.getTime() + minutes * 60_000);
}

function minutesAgo(minutes: number) {
  return new Date(now.getTime() - minutes * 60_000);
}

async function main() {
  console.log("Clearing existing data...");

  await prisma.auditLog.deleteMany();
  await prisma.notificationPreference.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.availability.deleteMany();
  await prisma.groupOrderItem.deleteMany();
  await prisma.groupOrderSummary.deleteMany();
  await prisma.pollVote.deleteMany();
  await prisma.pollOption.deleteMany();
  await prisma.poll.deleteMany();
  await prisma.foodSuggestion.deleteMany();
  await prisma.messageReaction.deleteMany();
  await prisma.message.deleteMany();
  await prisma.circleMembership.deleteMany();
  await prisma.circle.deleteMany();
  await prisma.breakSession.deleteMany();
  await prisma.breakSlot.deleteMany();
  await prisma.policyAssignment.deleteMany();
  await prisma.breakPolicy.deleteMany();
  await prisma.personalBreakSettings.deleteMany();
  await prisma.employeeDepartment.deleteMany();
  await prisma.team.deleteMany();
  await prisma.department.deleteMany();
  await prisma.invitation.deleteMany();
  await prisma.organizationMembership.deleteMany();
  await prisma.userProfile.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const organization = await prisma.organization.create({
    data: {
      id: "org_northwind",
      name: "Northwind Studio",
      slug: "northwind-studio",
      timezone: "Europe/London",
      departments: {
        create: [
          { id: "dept_product", name: "Product" },
          { id: "dept_engineering", name: "Engineering" },
          { id: "dept_marketing", name: "Marketing" },
        ],
      },
    },
  });

  const people = [
    {
      id: "usr_alex",
      email: "alex@breakroom.app",
      displayName: "Alex Morgan",
      jobTitle: "Product Designer",
      avatarColor: "#D9381E",
      role: "ADMIN" as const,
      departmentId: "dept_product",
    },
    {
      id: "usr_maya",
      email: "maya@breakroom.app",
      displayName: "Maya Chen",
      jobTitle: "Frontend Engineer",
      avatarColor: "#F5B700",
      role: "EMPLOYEE" as const,
      departmentId: "dept_engineering",
    },
    {
      id: "usr_theo",
      email: "theo@breakroom.app",
      displayName: "Theo Okafor",
      jobTitle: "Backend Engineer",
      avatarColor: "#8D464A",
      role: "MANAGER" as const,
      departmentId: "dept_engineering",
    },
    {
      id: "usr_priya",
      email: "priya@breakroom.app",
      displayName: "Priya Nair",
      jobTitle: "Brand Lead",
      avatarColor: "#006D3F",
      role: "EMPLOYEE" as const,
      departmentId: "dept_marketing",
    },
    {
      id: "usr_jonas",
      email: "jonas@breakroom.app",
      displayName: "Jonas Weber",
      jobTitle: "Data Analyst",
      avatarColor: "#795900",
      role: "EMPLOYEE" as const,
      departmentId: "dept_product",
    },
    {
      id: "usr_lena",
      email: "lena@breakroom.app",
      displayName: "Lena Rossi",
      jobTitle: "Copywriter",
      avatarColor: "#8F4C38",
      role: "EMPLOYEE" as const,
      departmentId: "dept_marketing",
    },
  ];

  for (const person of people) {
    await prisma.user.create({
      data: {
        id: person.id,
        email: person.email,
        passwordHash,
        displayName: person.displayName,
        jobTitle: person.jobTitle,
        avatarColor: person.avatarColor,
        emailVerifiedAt: now,
        timezone: "Europe/London",
        profile: {
          create: {
            bio:
              person.id === "usr_alex"
                ? "Product designer, coffee enthusiast, and lunch crew organiser."
                : null,
          },
        },
        personalSettings: { create: {} },
        memberships: {
          create: {
            organizationId: organization.id,
            role: person.role,
            status: "ACTIVE",
          },
        },
        notificationPreferences: {
          create: [
            { category: "break", inAppEnabled: true, pushEnabled: false },
            { category: "circles", inAppEnabled: true, pushEnabled: false },
            { category: "invitations", inAppEnabled: true, pushEnabled: false },
          ],
        },
      },
    });

    await prisma.employeeDepartment.create({
      data: { userId: person.id, departmentId: person.departmentId },
    });
  }

  const policy = await prisma.breakPolicy.create({
    data: {
      id: "policy_standard",
      organizationId: organization.id,
      name: "Standard 60",
      dailyAllowanceMinutes: 60,
      warningThresholdMinutes: 5,
      allowUnscheduledBreaks: true,
      allowOverlappingSlots: false,
      assignments: {
        create: {
          targetType: "ORGANIZATION",
          targetId: organization.id,
        },
      },
    },
  });

  const firstSlot = minutesFromNow(30);
  firstSlot.setUTCSeconds(0, 0);
  const secondSlot = minutesFromNow(150);
  secondSlot.setUTCSeconds(0, 0);

  await prisma.breakSlot.createMany({
    data: [
      {
        userId: "usr_alex",
        breakPolicyId: policy.id,
        day: startOfDay,
        plannedStart: firstSlot,
        plannedDurationMinutes: 30,
        note: "Lunch crew",
      },
      {
        userId: "usr_alex",
        breakPolicyId: policy.id,
        day: startOfDay,
        plannedStart: secondSlot,
        plannedDurationMinutes: 15,
        note: "Coffee + walk",
      },
    ],
  });

  const completedStart = minutesAgo(70);
  const completedEnd = minutesAgo(50);

  await prisma.breakSession.create({
    data: {
      userId: "usr_alex",
      organizationId: organization.id,
      breakPolicyId: policy.id,
      startedAt: completedStart,
      endedAt: completedEnd,
      plannedDurationMinutes: 20,
      actualDurationMinutes: 20,
      status: "COMPLETED",
    },
  });

  const lunchCrew = await prisma.circle.create({
    data: {
      id: "circ_lunch",
      name: "Design Lunch Crew",
      description: "Daily lunch plans, food polls, and the eternal ramen debate.",
      type: "COMPANY",
      visibility: "ORGANIZATION",
      organizationId: organization.id,
      ownerId: "usr_alex",
      avatarColor: "#ED6431",
      memberships: {
        create: people.map((person) => ({
          userId: person.id,
          role: person.id === "usr_alex" ? "OWNER" : "MEMBER",
          status: "ACTIVE",
        })),
      },
    },
  });

  const coffeeClub = await prisma.circle.create({
    data: {
      id: "circ_coffee",
      name: "Coffee & Walks",
      description: "A cross-company community for coffee runs and fresh-air breaks.",
      type: "COMMUNITY",
      visibility: "PUBLIC",
      ownerId: "usr_maya",
      avatarColor: "#B51D04",
      memberships: {
        create: [
          { userId: "usr_maya", role: "OWNER", status: "ACTIVE" },
          { userId: "usr_alex", role: "MEMBER", status: "ACTIVE" },
          { userId: "usr_lena", role: "MEMBER", status: "ACTIVE" },
        ],
      },
    },
  });

  const messages = [
    {
      circleId: lunchCrew.id,
      senderId: "usr_maya",
      body: "Lunch at 12:30? I am leaning towards the ramen place.",
      createdAt: minutesAgo(48),
    },
    {
      circleId: lunchCrew.id,
      senderId: "usr_theo",
      body: "Ramen works. Should we poll the group?",
      createdAt: minutesAgo(44),
    },
    {
      circleId: lunchCrew.id,
      senderId: "usr_alex",
      body: "Just added a poll — get your votes in before 12:00.",
      createdAt: minutesAgo(38),
    },
    {
      circleId: lunchCrew.id,
      senderId: "usr_priya",
      body: "Voted. Also: who wants bubble tea afterwards?",
      createdAt: minutesAgo(20),
    },
    {
      circleId: coffeeClub.id,
      senderId: "usr_maya",
      body: "Sunshine outside. Anyone up for a 15-minute walk at 3?",
      createdAt: minutesAgo(65),
    },
    {
      circleId: coffeeClub.id,
      senderId: "usr_lena",
      body: "I am in. Bringing the new oat milk place into the rotation.",
      createdAt: minutesAgo(60),
    },
  ];

  for (const message of messages) {
    await prisma.message.create({ data: { ...message, type: "TEXT" } });
  }

  const ramen = await prisma.foodSuggestion.create({
    data: {
      circleId: lunchCrew.id,
      suggestedById: "usr_maya",
      name: "Tonkotsu Ramen Bar",
      note: "Fast, close, and always reliable.",
      priceCents: 1400,
      currency: "USD",
    },
  });

  const bowls = await prisma.foodSuggestion.create({
    data: {
      circleId: lunchCrew.id,
      suggestedById: "usr_jonas",
      name: "Bowls & Greens",
      note: "Lighter option with big salads.",
      priceCents: 1200,
      currency: "USD",
    },
  });

  const tacos = await prisma.foodSuggestion.create({
    data: {
      circleId: lunchCrew.id,
      suggestedById: "usr_priya",
      name: "Taco Tuesday Truck",
      priceCents: 1100,
      currency: "USD",
    },
  });

  const poll = await prisma.poll.create({
    data: {
      id: "poll_lunch",
      circleId: lunchCrew.id,
      createdById: "usr_alex",
      question: "Where are we ordering lunch from?",
      status: "OPEN",
      closesAt: minutesFromNow(75),
      options: {
        create: [
          { label: ramen.name, foodSuggestionId: ramen.id },
          { label: bowls.name, foodSuggestionId: bowls.id },
          { label: tacos.name, foodSuggestionId: tacos.id },
        ],
      },
    },
    include: { options: true },
  });

  const votes: Record<string, string[]> = {
    [poll.options[0].id]: ["usr_maya", "usr_theo"],
    [poll.options[1].id]: ["usr_jonas"],
    [poll.options[2].id]: ["usr_priya", "usr_lena"],
  };

  for (const [optionId, userIds] of Object.entries(votes)) {
    for (const userId of userIds) {
      await prisma.pollVote.create({
        data: { pollId: poll.id, optionId, userId },
      });
    }
  }

  await prisma.groupOrderSummary.create({
    data: {
      circleId: lunchCrew.id,
      createdById: "usr_alex",
      status: "DRAFT",
      currency: "USD",
      estimatedTotalCents: 6600,
      note: "Coordination only — no payment has been collected.",
      items: {
        create: [
          { userId: "usr_alex", label: "Tonkotsu ramen", quantity: 1, unitPriceCents: 1400 },
          { userId: "usr_maya", label: "Spicy miso ramen", quantity: 1, unitPriceCents: 1400 },
          { userId: "usr_theo", label: "Gyoza side", quantity: 1, unitPriceCents: 700 },
          { userId: "usr_priya", label: "Veggie bowl", quantity: 1, unitPriceCents: 1200 },
          { userId: "usr_jonas", label: "Chicken bowl", quantity: 1, unitPriceCents: 1200 },
          { userId: "usr_lena", label: "Iced tea", quantity: 1, unitPriceCents: 700 },
        ],
      },
    },
  });

  const availability = [
    {
      userId: "usr_maya",
      status: "AVAILABLE" as const,
      note: "Free for a coffee walk",
      expiresAt: minutesFromNow(120),
    },
    {
      userId: "usr_theo",
      status: "ON_BREAK" as const,
      note: "Back around 3:15",
      expiresAt: minutesFromNow(45),
    },
    {
      userId: "usr_priya",
      status: "AVAILABLE" as const,
      note: "Lunch crew, obviously",
      expiresAt: minutesFromNow(90),
    },
    {
      userId: "usr_jonas",
      status: "BUSY" as const,
      note: "Deep work block",
      expiresAt: minutesFromNow(30),
    },
  ];

  for (const item of availability) {
    await prisma.availability.create({
      data: {
        userId: item.userId,
        status: item.status,
        note: item.note,
        audience: "CIRCLE",
        expiresAt: item.expiresAt,
      },
    });
  }

  await prisma.notification.createMany({
    data: [
      {
        recipientId: "usr_alex",
        type: "POLL_FINALIZED",
        title: "Lunch poll is heating up",
        body: "5 votes in Design Lunch Crew. Voting closes in about an hour.",
        href: "/circles/circ_lunch",
        createdAt: minutesAgo(18),
      },
      {
        recipientId: "usr_alex",
        type: "CIRCLE_MESSAGE",
        title: "New message from Priya",
        body: "Voted. Also: who wants bubble tea afterwards?",
        href: "/circles/circ_lunch",
        createdAt: minutesAgo(20),
      },
      {
        recipientId: "usr_alex",
        type: "BREAK_COMPLETED",
        title: "Break recorded",
        body: "Your 20-minute break this morning was saved.",
        href: "/breaks/history",
        readAt: minutesAgo(45),
        createdAt: minutesAgo(50),
      },
      {
        recipientId: "usr_alex",
        type: "CIRCLE_MESSAGE",
        title: "New message from Maya",
        body: "Sunshine outside. Anyone up for a 15-minute walk at 3?",
        href: "/circles/circ_coffee",
        readAt: minutesAgo(60),
        createdAt: minutesAgo(65),
      },
    ],
  });

  await prisma.auditLog.createMany({
    data: [
      {
        actorUserId: "usr_alex",
        organizationId: organization.id,
        action: "break_policy.created",
        targetType: "BreakPolicy",
        targetId: policy.id,
        metadata: { name: policy.name, dailyAllowanceMinutes: 60 },
      },
      {
        actorUserId: "usr_alex",
        organizationId: organization.id,
        action: "policy_assignment.created",
        targetType: "Organization",
        targetId: organization.id,
        metadata: { policyId: policy.id },
      },
    ],
  });

  console.log("Seed complete.");
  console.log(`Demo accounts (password: ${DEMO_PASSWORD}):`);
  for (const person of people) {
    console.log(`  ${person.email}  — ${person.displayName} (${person.role})`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
