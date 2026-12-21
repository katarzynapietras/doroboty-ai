import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { usePostHog } from "@posthog/react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { Application } from "./model";
import { usePrototype } from "./store";
import { workSampleContent } from "./work-sample-content";
import {
  LEGACY_WORK_SAMPLE_ID,
  MAX_SAMPLE_FIELD_LENGTH,
  workSampleAnswerSchema,
  workSampleDraftSchema,
  workSampleOpen,
  type WorkSampleAnswer,
  type WorkSampleId,
} from "./work-sample";

const fieldNames = ["solution", "decision", "verification"] as const;
const initialFields = { solution: "", decision: "", verification: "" };

export function WorkSampleMaterials({
  exerciseId,
  expanded = false,
}: {
  exerciseId: WorkSampleId;
  expanded?: boolean;
}) {
  const { prompt, scenario, examplesLabel, examples } = workSampleContent[exerciseId];
  return (
    <>
      <p>{prompt}</p>
      {scenario && <blockquote className="work-sample-example">{scenario}</blockquote>}
      <details className="work-sample-examples" open={expanded || undefined}>
        <summary>{examplesLabel}</summary>
        <ol>
          {examples.map((example) => (
            <li key={example}>{example}</li>
          ))}
        </ol>
      </details>
    </>
  );
}

export function WorkSampleResponse({
  response,
  exerciseId,
}: {
  response: WorkSampleAnswer;
  exerciseId: WorkSampleId;
}) {
  const { questions } = workSampleContent[exerciseId];
  return (
    <dl className="work-sample-response">
      {fieldNames.map((field) => (
        <div key={field}>
          <dt>{questions[field]}</dt>
          <dd>{response[field]}</dd>
        </div>
      ))}
    </dl>
  );
}

export function CandidateWorkSample({ application }: { application: Application }) {
  const { run } = usePrototype();
  const posthog = usePostHog();
  const sample = application.workSample;
  const [fields, setFields] = useState(
    sample?.status === "assigned" ? (sample.draft ?? initialFields) : initialFields,
  );
  const [attempted, setAttempted] = useState(false);
  const [message, setMessage] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const focusReceipt = useRef(false);

  useLayoutEffect(() => {
    if (sample?.status === "submitted" && focusReceipt.current) {
      heading.current?.focus();
      focusReceipt.current = false;
    }
  }, [sample?.status]);

  if (!sample) return null;
  const { exerciseId } = sample;
  const { questions, hints } = workSampleContent[exerciseId];
  const canEdit = sample.status === "assigned" && workSampleOpen(application.stage);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAttempted(true);
    const parsed = workSampleAnswerSchema.safeParse(fields);
    if (!parsed.success) {
      const field = parsed.error.issues[0]?.path[0];
      if (typeof field === "string")
        event.currentTarget.querySelector<HTMLTextAreaElement>(`[name="${field}"]`)?.focus();
      return;
    }
    void run(
      { type: "submit_work_sample", applicationId: application.id, fields: parsed.data },
      () => {
        posthog?.capture("work_sample_submitted", {
          job_id: application.jobId,
          company_id: application.companyId,
          exercise_id: exerciseId,
        });
        focusReceipt.current = true;
      },
    );
  }

  return (
    <>
      <h3 ref={heading} tabIndex={-1}>
        {sample.status === "submitted" ? "Zadanie oddane" : "Zadanie praktyczne"}
      </h3>
      <WorkSampleMaterials
        exerciseId={exerciseId}
        expanded={canEdit && exerciseId === LEGACY_WORK_SAMPLE_ID}
      />
      {sample.status === "submitted" ? (
        <>
          <p>Odpowiedź została zapisana i jest widoczna dla rekrutera.</p>
          <WorkSampleResponse response={sample.response} exerciseId={exerciseId} />
        </>
      ) : canEdit ? (
        <>
          <form className="work-sample-form" onSubmit={submit} noValidate>
            {fieldNames.map((field) => {
              const invalid =
                attempted && !workSampleAnswerSchema.shape[field].safeParse(fields[field]).success;
              const id = `work-sample-${field}`;
              return (
                <div className="field" key={field}>
                  <label htmlFor={id}>{questions[field]}</label>
                  <p className="record-caption" id={`${id}-hint`}>
                    {hints[field]}
                  </p>
                  <Textarea
                    id={id}
                    name={field}
                    required
                    maxLength={MAX_SAMPLE_FIELD_LENGTH}
                    rows={3}
                    value={fields[field]}
                    aria-invalid={invalid || undefined}
                    aria-describedby={invalid ? `${id}-hint ${id}-error` : `${id}-hint`}
                    onChange={(event) => {
                      setFields({ ...fields, [field]: event.target.value });
                      setMessage("");
                    }}
                  />
                  {invalid && (
                    <p className="error-message" id={`${id}-error`}>
                      Uzupełnij to pole.
                    </p>
                  )}
                </div>
              );
            })}
            <p className="record-caption">
              Po wysłaniu rekruter zobaczy odpowiedzi. Szkic możesz zapisać i dokończyć później.
            </p>
            <div className="record-actions">
              <Button type="submit">Wyślij zadanie</Button>
              <Button
                type="button"
                variant="outline"
                onClick={async () => {
                  const parsed = workSampleDraftSchema.safeParse(fields);
                  if (
                    parsed.success &&
                    (await run({
                      type: "save_work_sample",
                      applicationId: application.id,
                      fields: parsed.data,
                    }))
                  )
                    setMessage("Zapisano szkic zadania.");
                }}
              >
                Zapisz szkic zadania
              </Button>
            </div>
            <p className={message ? "record-caption" : "sr-only"} role="status">
              {message}
            </p>
          </form>
        </>
      ) : (
        <p>Możliwość oddania zadania została zamknięta.</p>
      )}
    </>
  );
}
