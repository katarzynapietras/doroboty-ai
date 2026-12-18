import { useState, type FormEvent, type Ref } from "react";
import { Button } from "@/components/ui/button";
import { FormSelect } from "@/components/ui/form-select";
import { Textarea } from "@/components/ui/textarea";
import { workSampleContent } from "./work-sample-content";
import { WorkSampleMaterials, WorkSampleResponse } from "./work-sample-form";
import type { Application } from "./model";
import {
  MAX_REVIEW_LENGTH,
  nextStepLabels,
  screeningDecisions,
  stepRecipient,
  workSampleScreeningSchema,
  type WorkSampleId,
  type WorkSampleNextStep,
  type WorkSampleScreeningStep,
} from "./work-sample";

export function WorkSampleEvidence({
  sample,
}: {
  sample: Extract<NonNullable<Application["workSample"]>, { status: "submitted" }>;
}) {
  const { exerciseId } = sample;
  return (
    <section aria-labelledby="sample-evidence-heading" className="work-sample-evidence">
      <h3 id="sample-evidence-heading">Oddane zadanie</h3>
      <WorkSampleResponse response={sample.response} exerciseId={exerciseId} />
      <details className="work-sample-task-context">
        <summary>{workSampleContent[exerciseId].contextLabel}</summary>
        <WorkSampleMaterials exerciseId={exerciseId} />
      </details>
    </section>
  );
}

export function WorkSampleCriteria({ exerciseId }: { exerciseId: WorkSampleId }) {
  const { criteria } = workSampleContent[exerciseId];
  return (
    <section className="work-sample-criteria" aria-labelledby="sample-criteria-heading">
      <h3 id="sample-criteria-heading">Kryteria oceny</h3>
      <ul>
        {criteria.map(([title, detail]) => (
          <li key={title}>
            <strong>{title}</strong>
            <p>{detail}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SavedWorkSampleStep({
  step,
  headingRef,
}: {
  step: WorkSampleNextStep;
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  const recipient = stepRecipient(step.decision);
  return (
    <section className="work-sample-step-summary" aria-labelledby="saved-next-step">
      <h3 id="saved-next-step" ref={headingRef} tabIndex={-1}>
        Zapisany następny krok
      </h3>
      <p>
        <strong>{nextStepLabels[step.decision]}</strong>
      </p>
      {recipient && <p>Wcześniejszy krok. Adresat: {recipient}.</p>}
      <p>{step.rationale}</p>
      {step.interviewNote && (
        <p>
          <strong>Notatka na rozmowę</strong> {step.interviewNote}
        </p>
      )}
      {step.question && (
        <p>
          <strong>Pytanie</strong> {step.question}
        </p>
      )}
      {step.excerpt && <blockquote>{step.excerpt}</blockquote>}
    </section>
  );
}

const decisions = screeningDecisions.map((value) => ({ value, label: nextStepLabels[value] }));
type StepField = "decision" | "rationale" | "interviewNote";
const fieldLabels = {
  rationale: "Uzasadnienie",
  interviewNote: "Prywatna notatka na rozmowę (opcjonalna)",
};

export function WorkSampleNextStepForm({
  saved,
  initialRationale = "",
  onSave,
}: {
  saved?: WorkSampleNextStep;
  initialRationale?: string;
  onSave: (step: WorkSampleScreeningStep) => Promise<boolean>;
}) {
  const [values, setValues] = useState({
    decision: screeningDecisions.find((decision) => decision === saved?.decision) ?? "",
    rationale: saved?.rationale ?? initialRationale,
    interviewNote: saved?.interviewNote ?? "",
  });
  const [errors, setErrors] = useState<Partial<Record<StepField, string>>>({});
  const fields: Exclude<StepField, "decision">[] = ["rationale"];
  const inviting = values.decision === "invite";
  if (inviting) fields.push("interviewNote");
  function update(field: StepField, value: string) {
    setValues((previous) => ({ ...previous, [field]: value }));
    setErrors((previous) => ({ ...previous, [field]: undefined }));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = workSampleScreeningSchema.safeParse({
      decision: values.decision,
      rationale: values.rationale,
      interviewNote: inviting ? values.interviewNote.trim() || undefined : undefined,
    });
    const validation: typeof errors = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as StepField;
        validation[field] =
          field === "decision"
            ? "Wybierz następny krok."
            : field === "rationale"
              ? "Podaj krótkie uzasadnienie."
              : issue.message;
      }
    }
    const first = (["decision", ...fields] as const).find((field) => validation[field]);
    setErrors(validation);
    if (first) {
      event.currentTarget.querySelector<HTMLElement>(`#next-step-${first}`)?.focus();
      return;
    }
    if (parsed.success) void onSave(parsed.data);
  }

  return (
    <form
      className="work-sample-form work-sample-review"
      aria-labelledby="next-step-heading"
      noValidate
      onSubmit={submit}
    >
      <h3 id="next-step-heading">Następny krok</h3>
      <div className="field">
        <label htmlFor="next-step-decision">Decyzja</label>
        <FormSelect
          id="next-step-decision"
          ariaLabel="Decyzja"
          options={decisions}
          placeholder="Wybierz decyzję"
          value={values.decision}
          invalid={!!errors.decision}
          describedBy={errors.decision ? "next-step-decision-error" : undefined}
          required
          onValueChange={(value) => update("decision", value)}
        />
        {errors.decision && (
          <p className="error-message" id="next-step-decision-error">
            {errors.decision}
          </p>
        )}
      </div>
      {fields.map((field) => (
        <div className="field" key={field}>
          <label htmlFor={`next-step-${field}`}>{fieldLabels[field]}</label>
          <Textarea
            id={`next-step-${field}`}
            required={field === "rationale"}
            maxLength={MAX_REVIEW_LENGTH}
            value={values[field]}
            aria-invalid={!!errors[field] || undefined}
            aria-describedby={errors[field] ? `next-step-${field}-error` : undefined}
            onChange={(event) => update(field, event.target.value)}
          />
          {errors[field] && (
            <p className="error-message" id={`next-step-${field}-error`}>
              {errors[field]}
            </p>
          )}
        </div>
      ))}
      <div className="record-actions">
        <Button type="submit">Zapisz następny krok</Button>
      </div>
    </form>
  );
}
