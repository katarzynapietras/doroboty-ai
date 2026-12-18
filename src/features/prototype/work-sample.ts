import { z } from "zod";
import type { Application, Person, Stage } from "./model";

export const WORK_SAMPLE_JOB_ID = "20000000-0000-4000-8000-000000000004";
export const WORK_SAMPLE_COMPANY_ID = "10000000-0000-4000-8000-000000000001";
export const LEGACY_WORK_SAMPLE_ID = "apply-mid-v1";
export const ROUTING_WORK_SAMPLE_ID = "apply-mid-v2";
export const WORK_SAMPLE_ID = "apply-mid-v3";
export const MAX_SAMPLE_FIELD_LENGTH = 2000;
export const MAX_REVIEW_LENGTH = 1000;

const exerciseIdSchema = z.enum([LEGACY_WORK_SAMPLE_ID, ROUTING_WORK_SAMPLE_ID, WORK_SAMPLE_ID]);
export type WorkSampleId = z.infer<typeof exerciseIdSchema>;

const draftText = z.string().trim().max(MAX_SAMPLE_FIELD_LENGTH);
const sampleText = draftText.min(1);
export const workSampleDraftSchema = z.object({
  solution: draftText,
  decision: draftText,
  verification: draftText,
});
export const workSampleAnswerSchema = z.object({
  solution: sampleText,
  decision: sampleText,
  verification: sampleText,
});
export type WorkSampleAnswer = z.infer<typeof workSampleAnswerSchema>;

export const decisionLabels = {
  invite: "Zaproszę",
  clarify: "Potrzebuję doprecyzowania",
  decline: "Nie zaproszę",
};

const reviewInputSchema = z.object({
  decision: z.enum(["invite", "clarify", "decline"]),
  rationale: z.string().trim().min(1).max(MAX_REVIEW_LENGTH),
});
const reviewSchema = reviewInputSchema.extend({ savedAt: z.iso.datetime() });

export const nextStepLabels = {
  invite: "Zaproś na rozmowę",
  ask_candidate: "Dopytaj kandydata",
  consult_manager: "Skonsultuj z menedżerem",
  reject: "Zakończ proces",
};

const shortAnswer = z.string().trim().min(1).max(MAX_REVIEW_LENGTH);
export const screeningDecisions = ["invite", "reject"] as const;
const screeningFields = { rationale: shortAnswer, interviewNote: shortAnswer.optional() };
const nextStepFields = {
  decision: z.enum(["invite", "ask_candidate", "consult_manager", "reject"]),
  ...screeningFields,
  question: shortAnswer.optional(),
  excerpt: z.string().trim().min(1).max(MAX_SAMPLE_FIELD_LENGTH).optional(),
};

export function stepRecipient(decision: string) {
  if (decision === "ask_candidate") return "Kandydat";
  if (decision === "consult_manager") return "Menedżer zatrudniający";
}

export const workSampleNextStepSchema = z.object(nextStepFields).superRefine((step, ctx) => {
  const needsQuestion = !!stepRecipient(step.decision);
  if (needsQuestion !== !!step.question)
    ctx.addIssue({ code: "custom", path: ["question"], message: "Wpisz pytanie do adresata." });
  if ((step.decision === "consult_manager") !== !!step.excerpt)
    ctx.addIssue({ code: "custom", path: ["excerpt"], message: "Wskaż fragment odpowiedzi." });
  if (step.interviewNote && step.decision !== "invite")
    ctx.addIssue({ code: "custom", path: ["interviewNote"], message: "Notatka dotyczy rozmowy." });
});
export type WorkSampleNextStep = z.infer<typeof workSampleNextStepSchema>;

export const workSampleScreeningSchema = z
  .strictObject({ ...screeningFields, decision: z.enum(screeningDecisions) })
  .refine((step) => !step.interviewNote || step.decision === "invite", {
    path: ["interviewNote"],
    message: "Notatka dotyczy rozmowy.",
  });
export type WorkSampleScreeningStep = z.infer<typeof workSampleScreeningSchema>;

export function isWorkSampleExcerpt(response: WorkSampleAnswer, excerpt: string) {
  return Object.values(response).some((answer) => answer.includes(excerpt));
}

const assignmentSchema = z.object({
  exerciseId: exerciseIdSchema,
  assignedAt: z.iso.datetime(),
});

export const workSampleSchema = z.discriminatedUnion("status", [
  assignmentSchema.extend({
    status: z.literal("assigned"),
    draft: workSampleDraftSchema.optional(),
  }),
  assignmentSchema.extend({
    status: z.literal("submitted"),
    response: workSampleAnswerSchema,
    submittedAt: z.iso.datetime(),
    review: reviewSchema.optional(),
  }),
]);

export function isWorkSampleJob(jobId: string, companyId: string) {
  return jobId === WORK_SAMPLE_JOB_ID && companyId === WORK_SAMPLE_COMPANY_ID;
}

export function beforeInterview(stage: Stage) {
  return stage === "submitted" || stage === "reviewed";
}

export function workSampleStepStage(stage: Stage, decision: WorkSampleNextStep["decision"]) {
  if (!beforeInterview(stage)) return undefined;
  if (decision === "invite") return "interview_invited";
  if (decision === "reject") return "rejected";
  return stage;
}

function sameStep(previous: WorkSampleNextStep | undefined, step: WorkSampleNextStep) {
  return (
    previous?.decision === step.decision &&
    previous.rationale === step.rationale &&
    previous.interviewNote === step.interviewNote &&
    previous.question === step.question &&
    previous.excerpt === step.excerpt
  );
}

export function workSampleOpen(stage: Stage) {
  return stage !== "rejected" && stage !== "withdrawn" && stage !== "hired";
}

export function workSampleStatus(application: Pick<Application, "stage" | "workSample">) {
  if (application.workSample?.status === "submitted") return "Zadanie oddane";
  if (application.workSample) {
    return workSampleOpen(application.stage) ? "Zadanie czeka na odpowiedź" : "Zadanie zamknięte";
  }
}

export type WorkSampleAction =
  | { type: "assign_work_sample"; applicationId: string }
  | { type: "save_work_sample"; applicationId: string; fields: WorkSampleAnswer }
  | { type: "submit_work_sample"; applicationId: string; fields: WorkSampleAnswer }
  | {
      type: "record_work_sample_step";
      applicationId: string;
      step: WorkSampleNextStep;
    };

export function updateWorkSample(
  application: Application,
  person: Person | undefined,
  action: WorkSampleAction,
  now: string,
) {
  const sample = application.workSample;
  const employer = person?.role === "employer" && person.companyId === application.companyId;
  const candidate = person?.role === "candidate" && person.id === application.candidateId;
  if (action.type === "assign_work_sample") {
    if (
      !employer ||
      !isWorkSampleJob(application.jobId, application.companyId) ||
      !beforeInterview(application.stage) ||
      sample
    )
      throw new Error("Nie można zlecić zadania w tym zgłoszeniu.");
    application.workSample = { status: "assigned", exerciseId: WORK_SAMPLE_ID, assignedAt: now };
  } else if (action.type === "record_work_sample_step") {
    if (!employer || sample?.status !== "submitted")
      throw new Error("Ocena tego zadania jest niedostępna.");
    const step = workSampleScreeningSchema.parse(action.step);
    if (sameStep(application.events.at(-1)?.workSampleStep, step)) return;
    const stage = workSampleStepStage(application.stage, step.decision);
    if (!stage) throw new Error("Wybór następnego kroku jest niedostępny na tym etapie.");
    application.stage = stage;
    application.events.push({ stage, at: now, note: "", workSampleStep: step });
  } else {
    if (!candidate || sample?.status !== "assigned" || !workSampleOpen(application.stage))
      throw new Error("Edycja tego zadania jest niedostępna.");
    if (action.type === "save_work_sample") {
      sample.draft = workSampleDraftSchema.parse(action.fields);
    } else {
      application.workSample = {
        status: "submitted",
        exerciseId: sample.exerciseId,
        assignedAt: sample.assignedAt,
        submittedAt: now,
        response: workSampleAnswerSchema.parse(action.fields),
      };
    }
  }
}
