// Explicitly fictional preview data. Never used as a fallback for a live API failure.
export const examples = {
  darija: "kanhess b douleur f sdri w ma9aderch ntnefess",
  arabic: "عندي حكة وطفح جلدي منذ يومين",
  french: "Mon enfant a de la fièvre depuis deux jours.",
};

export function createDemo(now = Date.now()) {
  const ago = (seconds) => new Date(now - seconds * 1000).toISOString();
  const definitions = [
    ["urgence", 3, 1, 1, 1],
    ["pediatrie", 4, 2, 1, 1],
    ["cardiologie", 2, 0, 0, 2],
    ["generaliste", 5, 3, 0, 2],
    ["dermatologie", 2, 2, 0, 0],
    ["gastroenterologie", 2, 1, 1, 0],
  ];
  const specialties = definitions.map(
    ([specialtyTag, totalSlots, availableSlots, reservedSlots, busySlots]) => ({
      specialtyTag,
      totalSlots,
      availableSlots,
      reservedSlots,
      busySlots,
      breakSlots: 0,
      offlineSlots: 0,
      availableCapacity: availableSlots,
      availabilityRatePct: (availableSlots / totalSlots) * 100,
    }),
  );
  const requests = [
    {
      id: "DEMO-1048",
      specialtyHint: "urgence",
      urgencyScore: 3,
      status: "PENDING",
      patientText: examples.darija,
      createdAt: ago(210),
    },
    {
      id: "DEMO-1047",
      specialtyHint: "cardiologie",
      urgencyScore: 3,
      status: "PENDING",
      patientText:
        "Cas fictif de demande en cardiologie, en attente de disponibilité.",
      createdAt: ago(330),
    },
    {
      id: "DEMO-1046",
      specialtyHint: "pediatrie",
      urgencyScore: 2,
      status: "PROPOSED",
      patientText: examples.french,
      assignedProfessionalName: "Dr. Amine · sample",
      createdAt: ago(480),
      proposedAt: ago(475),
    },
    {
      id: "DEMO-1045",
      specialtyHint: "generaliste",
      urgencyScore: 1,
      status: "ACCEPTED",
      patientText: "Cas fictif de consultation générale.",
      assignedProfessionalName: "Dr. Lina · sample",
      createdAt: ago(650),
      proposedAt: ago(647),
      acceptedAt: ago(635),
    },
    {
      id: "DEMO-1044",
      specialtyHint: "dermatologie",
      urgencyScore: 1,
      status: "PENDING",
      patientText: examples.arabic,
      createdAt: ago(180),
    },
    {
      id: "DEMO-1043",
      specialtyHint: "gastroenterologie",
      urgencyScore: 2,
      status: "PROPOSED",
      patientText: "Cas fictif de consultation en gastroentérologie.",
      assignedProfessionalName: "Dr. Sami · sample",
      createdAt: ago(400),
      proposedAt: ago(396),
    },
    {
      id: "DEMO-1042",
      specialtyHint: "generaliste",
      urgencyScore: 1,
      status: "CLOSED",
      patientText: "Cas fictif : consultation terminée.",
      assignedProfessionalName: "Dr. Nour · sample",
      createdAt: ago(1800),
      proposedAt: ago(1797),
      acceptedAt: ago(1785),
      closedAt: ago(900),
    },
    {
      id: "DEMO-1041",
      specialtyHint: "pediatrie",
      urgencyScore: 2,
      status: "CLOSED",
      patientText: "Cas fictif : consultation pédiatrique terminée.",
      assignedProfessionalName: "Dr. Amine · sample",
      createdAt: ago(2400),
      proposedAt: ago(2396),
      acceptedAt: ago(2380),
      closedAt: ago(1600),
    },
  ].map((r) => ({
    ...r,
    patientId: `sample-${r.id}`,
    assignedProfessionalId: r.assignedProfessionalName
      ? "sample-professional"
      : null,
  }));
  const recentEvents = [
    ["request.created.v1", "DEMO-1044", true, 180],
    ["request.triaged.v1", "DEMO-1048", true, 205],
    ["request.created.v1", "DEMO-1048", true, 210],
    ["availability.changed.v1", "sample-slot-cardio", false, 300],
    ["dispatch.proposed.v1", "DEMO-1043", true, 396],
    ["dispatch.proposed.v1", "DEMO-1046", true, 475],
  ].map(([eventType, aggregateId, published, seconds], i) => ({
    eventId: `sample-event-${i}`,
    eventType,
    aggregateId,
    published,
    occurredAt: ago(seconds),
  }));
  const events = {
    totalEvents: recentEvents.length,
    publishedEvents: 5,
    unpublishedEvents: 1,
    recentEvents,
  };
  const metrics = {
    totalRequests: 8,
    pendingRequests: 3,
    proposedRequests: 2,
    acceptedRequests: 1,
    closedRequests: 2,
    failedRequests: 0,
    totalAssignments: 5,
    serviceRatePct: 37.5,
    p95TtfaMs: 5000,
  };
  const availability = {
    totalSlots: 18,
    availableSlots: 9,
    availableCapacity: 9,
    specialties,
  };
  return {
    requests,
    summary: {
      generatedAt: new Date(now).toISOString(),
      metrics,
      availability,
      events,
    },
  };
}

export function demoTransitions(request) {
  return [
    [
      request.createdAt,
      null,
      "PENDING",
      "Sample request entered the priority queue.",
    ],
    [
      request.proposedAt,
      "PENDING",
      "RESERVED",
      "Sample available slot reserved.",
    ],
    [
      request.proposedAt,
      "RESERVED",
      "PROPOSED",
      "Sample proposal sent to the assigned professional.",
    ],
    [request.acceptedAt, "PROPOSED", "ACCEPTED", "Sample proposal accepted."],
    [
      request.closedAt,
      "ACCEPTED",
      "CLOSED",
      "Sample consultation closed and slot released.",
    ],
  ]
    .filter(([time]) => time)
    .map(([occurredAt, fromStatus, toStatus, reason]) => ({
      occurredAt,
      fromStatus,
      toStatus,
      reason,
    }));
}

export function demoTriage(text) {
  const key = Object.keys(examples).find(
    (key) => examples[key] === text.trim(),
  );
  if (!key)
    throw new Error(
      "This preview only contains the three example responses. Choose an example, or connect to live data to analyze your own message.",
    );
  const values = {
    darija: {
      specialtyHint: "urgence",
      urgencyScore: 3,
      symptoms: ["chest_pain", "breathing_difficulty"],
      urgencyReason:
        "Illustrative critical-symptom rule: chest pain with breathing difficulty.",
      confidence: null,
      mode: "sample+safety-floor",
    },
    arabic: {
      specialtyHint: "dermatologie",
      urgencyScore: 1,
      symptoms: ["skin_rash", "itching"],
      urgencyReason: "Illustrative skin-symptom routing example.",
      confidence: null,
      mode: "sample",
    },
    french: {
      specialtyHint: "pediatrie",
      urgencyScore: 2,
      symptoms: ["fever"],
      urgencyReason: "Illustrative pediatric routing example.",
      confidence: null,
      mode: "sample",
    },
  };
  return { ...values[key], sourceModel: "Recorded sample · no model called" };
}
