import { describe, expect, it } from "vitest";
import { initialState, transition, type Action, type State } from "./model";
import { parseState, serializeState } from "./storage";
import {
  LEGACY_WORK_SAMPLE_ID,
  ROUTING_WORK_SAMPLE_ID,
  WORK_SAMPLE_ID,
  WORK_SAMPLE_JOB_ID,
  type WorkSampleNextStep,
} from "./work-sample";

const time = "2026-12-01T10:00:00.000Z";
const applicationId = "work-sample-anna";
const assign = { type: "assign_work_sample", applicationId } as const;
function nextStep(step: WorkSampleNextStep): Action {
  return { type: "record_work_sample_step", applicationId, step };
}
const fields = {
  solution: "Read the invoice fields into a draft sheet.",
  decision: "Send mismatched amounts to finance for manual verification.",
  verification: "Compare processing time and corrections before and after the pilot.",
};

function act(state: State, id: string, action: Action) {
  return transition({ ...state, activePersonId: id }, action, time);
}

function apply() {
  const state = initialState();
  expect(parseState(serializeState(state))).toEqual(state);
  return transition(
    { ...state, activePersonId: "candidate-anna" },
    {
      type: "submit",
      jobId: WORK_SAMPLE_JOB_ID,
      notes: "",
      generated: "",
      answer: "I have experience redesigning customer service workflows.",
      consent: true,
    },
    time,
    applicationId,
  );
}

describe("Apply mid work sample", () => {
  it("preserves drafts and immutable answers and invites directly in one idempotent event", () => {
    const assigned = act(apply(), "employer-brightlabs", assign);
    expect(assigned.applications.at(-1)?.workSample?.exerciseId).toBe(WORK_SAMPLE_ID);
    const draft = act(assigned, "candidate-anna", {
      type: "save_work_sample",
      applicationId,
      fields,
    });
    const restored = parseState(serializeState(draft));
    expect(restored.applications.at(-1)?.workSample).toMatchObject({
      status: "assigned",
      draft: fields,
    });
    const submit = { type: "submit_work_sample", applicationId, fields } as const;
    const submitted = act(restored, "candidate-anna", submit);
    expect(() => act(submitted, "candidate-anna", submit)).toThrow("Edycja");
    expect(() => act(submitted, "candidate-anna", { ...submit, type: "save_work_sample" })).toThrow(
      "Edycja",
    );
    const invite = nextStep({
      decision: "invite",
      rationale: "Identifies a personal decision and verifies it.",
      interviewNote: "Ask how finance confirmed the amount in the source document.",
    });
    const reviewed = act(submitted, "employer-brightlabs", invite);
    expect(act(reviewed, "employer-brightlabs", invite)).toEqual(reviewed);
    const application = parseState(serializeState(reviewed)).applications.at(-1);
    expect(application?.stage).toBe("interview_invited");
    expect(application?.events).toHaveLength(2);
    expect(application?.events.at(-1)).toMatchObject({
      stage: "interview_invited",
      workSampleStep: {
        decision: "invite",
        interviewNote: "Ask how finance confirmed the amount in the source document.",
      },
    });
    expect(application?.workSample).toMatchObject({
      status: "submitted",
      response: fields,
    });
    expect(application?.workSample).not.toHaveProperty("draft");
    const interviewed = act(reviewed, "employer-brightlabs", {
      type: "stage",
      applicationId,
      stage: "first_conversation_held",
      note: "",
    });
    const continued = act(interviewed, "employer-brightlabs", {
      type: "stage",
      applicationId,
      stage: "continued",
      note: "",
    });
    expect(continued.applications.at(-1)?.events.map(({ stage }) => stage)).toEqual([
      "submitted",
      "interview_invited",
      "first_conversation_held",
      "continued",
    ]);
  });

  it("upgrades an open unstarted routing assignment while preserving the original context of work in progress", () => {
    const assigned = act(apply(), "employer-brightlabs", assign);
    const application = assigned.applications.at(-1)!;
    const routingAssignment = {
      status: "assigned",
      exerciseId: ROUTING_WORK_SAMPLE_ID,
      assignedAt: time,
    } as const;
    const restoreSample = () =>
      parseState(serializeState(assigned)).applications.at(-1)?.workSample;

    application.workSample = routingAssignment;
    expect(restoreSample()).toEqual({ ...routingAssignment, exerciseId: WORK_SAMPLE_ID });

    application.workSample = {
      ...routingAssignment,
      draft: { solution: "", decision: "", verification: "" },
    };
    expect(restoreSample()?.exerciseId).toBe(WORK_SAMPLE_ID);

    application.workSample = {
      ...routingAssignment,
      draft: { solution: "Both topics get a label.", decision: "", verification: "" },
    };
    expect(restoreSample()).toEqual(application.workSample);

    application.workSample = {
      status: "submitted",
      exerciseId: ROUTING_WORK_SAMPLE_ID,
      assignedAt: time,
      submittedAt: time,
      response: {
        solution: "Both topics get a label.",
        decision: "Require manual approval.",
        verification: "Compare with a manually labeled set.",
      },
    };
    expect(restoreSample()).toEqual(application.workSample);
  });

  it("rejects cross-role, cross-company, duplicate and closed actions", () => {
    const application = apply();
    expect(() => act(application, "candidate-anna", assign)).toThrow("zlecić");
    expect(() => act(application, "employer-northstar", assign)).toThrow("zlecić");
    expect(() =>
      act(application, "employer-brightlabs", { ...assign, applicationId: "application-example" }),
    ).toThrow("zlecić");
    const assigned = act(application, "employer-brightlabs", assign);
    expect(() => act(assigned, "employer-brightlabs", assign)).toThrow("zlecić");
    const submit = { type: "submit_work_sample", applicationId, fields } as const;
    expect(() => act(assigned, "candidate-marek", submit)).toThrow("Edycja");
    expect(() =>
      act(assigned, "candidate-anna", { ...submit, fields: { ...fields, decision: " " } }),
    ).toThrow();
    const withdrawn = act(assigned, "candidate-anna", { type: "withdraw", applicationId });
    expect(() => act(withdrawn, "candidate-anna", submit)).toThrow("Edycja");
    const rejected = act(assigned, "employer-brightlabs", {
      type: "stage",
      applicationId,
      stage: "rejected",
      note: "",
    });
    expect(() => act(rejected, "candidate-anna", submit)).toThrow("Edycja");
    const submitted = act(assigned, "candidate-anna", submit);
    const review = nextStep({ decision: "invite", rationale: "Discuss the exception policy." });
    expect(() => act(submitted, "employer-northstar", review)).toThrow("Ocena");
    expect(() => act(submitted, "candidate-anna", review)).toThrow("Ocena");
  });

  it("preserves legacy questions and consultations without accepting them as new decisions", () => {
    const assigned = act(apply(), "employer-brightlabs", assign);
    const submitted = act(assigned, "candidate-anna", {
      type: "submit_work_sample",
      applicationId,
      fields,
    });
    const app = submitted.applications.at(-1)!;
    const oldReview = { decision: "clarify", rationale: "Old evaluation", savedAt: time } as const;
    app.workSample = {
      status: "submitted",
      response: fields,
      exerciseId: LEGACY_WORK_SAMPLE_ID,
      assignedAt: time,
      submittedAt: time,
      review: oldReview,
    };
    const question = {
      decision: "ask_candidate",
      rationale: "Personal contribution is unclear.",
      question: "Which rule did you choose?",
    } as const;
    const consultation = {
      decision: "consult_manager",
      rationale: "Process ownership is unclear.",
      question: "Can the operator split tickets?",
      excerpt: fields.decision,
    } as const;
    for (const step of [question, consultation]) {
      expect(() => act(submitted, "employer-brightlabs", nextStep(step))).toThrow();
      app.events.push({ stage: "submitted", at: time, note: "", workSampleStep: step });
    }
    const invalidHistory = structuredClone(submitted);
    invalidHistory.applications.at(-1)!.events.at(-1)!.workSampleStep!.excerpt = "Invented quote";
    expect(() => parseState(serializeState(invalidHistory))).toThrow("Nieprawidłowy plik");
    const restored = parseState(serializeState(submitted));
    const close = nextStep({
      decision: "reject",
      rationale: "Routing accuracy is not demonstrated.",
    });
    const closed = act(restored, "employer-brightlabs", close);
    expect(act(closed, "employer-brightlabs", close)).toEqual(closed);
    const application = parseState(serializeState(closed)).applications.at(-1)!;
    expect(application.events.map((event) => event.stage)).toEqual([
      "submitted",
      "submitted",
      "submitted",
      "rejected",
    ]);
    expect(application.events[1].workSampleStep).toEqual(question);
    expect(application.events[2].workSampleStep).toEqual(consultation);
    expect(application.workSample).toMatchObject({ review: oldReview });
    expect(() =>
      act(closed, "employer-brightlabs", nextStep({ decision: "invite", rationale: "Invite" })),
    ).toThrow("etapie");
  });
});
