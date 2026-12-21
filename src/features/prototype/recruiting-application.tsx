import { useLayoutEffect, useRef, useState } from "react";
import { usePostHog } from "@posthog/react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ApplicationRecord } from "./application-record";
import { nextStages, stageLabels, type Application } from "./model";
import { usePrototype } from "./store";
import {
  SavedWorkSampleStep,
  WorkSampleCriteria,
  WorkSampleEvidence,
  WorkSampleNextStepForm,
} from "./work-sample-next-step";
import { beforeInterview, decisionLabels, isWorkSampleJob, workSampleStatus } from "./work-sample";

export function RecruitingApplication({ application }: { application: Application }) {
  const { state, run } = usePrototype();
  const posthog = usePostHog();
  const [note, setNote] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const statusRef = useRef<HTMLSpanElement>(null);
  const pendingFocus = useRef(false);
  const stepFocus = useRef(false);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const assignmentFocus = useRef(false);
  const taskStatusRef = useRef<HTMLParagraphElement>(null);
  const company = state.companies.find((item) => item.id === application.companyId);
  const availableStages = nextStages[application.stage];
  const sample = application.workSample;
  const submittedSample = sample?.status === "submitted" ? sample : undefined;
  const canRecordStep = !!submittedSample && beforeInterview(application.stage);
  const savedStep = application.events
    .filter((event) => !!event.workSampleStep)
    .at(-1)?.workSampleStep;
  const taskOffer = isWorkSampleJob(application.jobId, application.companyId);
  const canAssign = taskOffer && beforeInterview(application.stage) && !sample;

  useLayoutEffect(() => {
    if (pendingFocus.current) {
      statusRef.current?.focus();
      pendingFocus.current = false;
    }
    if (stepFocus.current) {
      stepHeading.current?.focus();
      stepFocus.current = false;
    }
  }, [application.stage]);

  useLayoutEffect(() => {
    if (sample && assignmentFocus.current) {
      taskStatusRef.current?.focus();
      assignmentFocus.current = false;
    }
  }, [sample]);

  return (
    <>
      <ApplicationRecord
        application={application}
        companyName={company?.name ?? ""}
        audience="employer"
        history={application.events}
        statusRef={statusRef}
        priority={
          submittedSample && (
            <>
              <WorkSampleEvidence sample={submittedSample} />
              <WorkSampleCriteria exerciseId={submittedSample.exerciseId} />
              {savedStep && <SavedWorkSampleStep step={savedStep} headingRef={stepHeading} />}
              {submittedSample.review && (
                <details className="work-sample-step-summary" open={!savedStep || undefined}>
                  <summary>Wcześniejsza ocena</summary>
                  <p>{decisionLabels[submittedSample.review.decision]}</p>
                  <p>{submittedSample.review.rationale}</p>
                </details>
              )}
              {canRecordStep && (
                <WorkSampleNextStepForm
                  saved={savedStep}
                  initialRationale={submittedSample.review?.rationale}
                  onSave={(step) =>
                    run(
                      { type: "record_work_sample_step", applicationId: application.id, step },
                      () => {
                        stepFocus.current = true;
                        setAnnouncement("Zapisano następny krok.");
                      },
                    )
                  }
                />
              )}
            </>
          )
        }
        footer={
          canRecordStep ? undefined : availableStages.length > 0 ? (
            <>
              <p className="record-caption">Notatka zapisze się w historii po zmianie etapu.</p>
              <div className="record-actions">
                {availableStages.map((stage) => (
                  <Button
                    key={stage}
                    variant={stage === "rejected" ? "outline" : "default"}
                    onClick={() => {
                      void run(
                        { type: "stage", applicationId: application.id, stage, note },
                        () => {
                          posthog?.capture("application_stage_changed", {
                            job_id: application.jobId,
                            company_id: application.companyId,
                            from_stage: application.stage,
                            to_stage: stage,
                          });
                          setNote("");
                          setAnnouncement(`Zapisano etap: ${stageLabels[stage]}.`);
                          pendingFocus.current = true;
                        },
                      );
                    }}
                  >
                    {stageLabels[stage]}
                  </Button>
                ))}
              </div>
            </>
          ) : (
            <p className="record-caption">
              {stageLabels[application.stage]}. Brak kolejnych działań w tym procesie.
            </p>
          )
        }
      >
        {canAssign ? (
          <div className="work-sample-assignment">
            <Button
              type="button"
              onClick={() => {
                void run({ type: "assign_work_sample", applicationId: application.id }, () => {
                  posthog?.capture("work_sample_assigned", {
                    job_id: application.jobId,
                    company_id: application.companyId,
                  });
                  assignmentFocus.current = true;
                  setAnnouncement("Zlecono zadanie praktyczne.");
                });
              }}
            >
              Zleć zadanie praktyczne
            </Button>
          </div>
        ) : sample?.status === "assigned" ? (
          <p ref={taskStatusRef} tabIndex={-1} className="record-caption work-sample-assignment">
            {workSampleStatus(application)}.
          </p>
        ) : null}
        {!canRecordStep && availableStages.length > 0 ? (
          <div className={canAssign || sample ? "work-sample-stage-note" : undefined}>
            <h3>
              <label htmlFor="recruiting-note">Notatka rekrutacyjna</label>
            </h3>
            <p className="record-caption" id="recruiting-note-hint">
              Widoczna tylko pracodawcy w tym scenariuszu.
            </p>
            <Textarea
              id="recruiting-note"
              aria-label="Notatka rekrutacyjna (widoczna pracodawcy)"
              aria-describedby="recruiting-note-hint"
              maxLength={12000}
              rows={4}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Co warto sprawdzić w rozmowie?"
            />
          </div>
        ) : null}
      </ApplicationRecord>
      <p role="status" className="sr-only">
        {announcement}
      </p>
    </>
  );
}
