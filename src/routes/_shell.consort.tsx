import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { PageHeader } from "@/components/page-header";
import { MoreActions } from "@/components/layout/more-actions";
import { DataSourcePicker } from "@/components/layout/data-source-picker";
import { useAssessment } from "@/lib/assessment/use-assessment";
import { usePatients } from "@/lib/assessment/patients";
import { buildPhenotype } from "@/lib/engine/phenotype";
import { predictOvarianResponse } from "@/lib/engine/ovarian-response";
import { logAudit } from "@/lib/engine/audit";
import {
  CONSORT_CALCULATOR_VERSION,
  calculateConsortDose,
  consortStatusLabel,
} from "@/lib/engine/consort-dose";
import { saveConsortDose } from "@/lib/engine/consort-store";
import { ConsortActions, ConsortSection } from "@/components/engine/consort-panel";
import { WorkflowStepper } from "@/components/workflow-stepper";

const title = "CONSORT Starting Dose Calculator — IVF Ai Calc";
const description =
  "Individualized recombinant FSH starting dose calculated with the validated CONSORT methodology from age, BMI, basal FSH and antral follicle count, with full variable validation and evidence traceability.";

export const Route = createFileRoute("/_shell/consort")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ConsortPage,
});

function ConsortPage() {
  const { draft } = useAssessment();
  const { records } = usePatients();
  const [selected, setSelected] = useState<string>("draft");

  const source = useMemo(() => {
    const patient = records.find((r) => r.id === selected);
    if (patient)
      return {
        id: patient.id,
        name: patient.name,
        values: patient.values,
        cycles: patient.cycleRecords,
      };
    return {
      id: "draft",
      name: String(draft.values["fullName"] ?? "Current assessment draft"),
      values: draft.values,
      cycles: draft.cycles,
    };
  }, [records, selected, draft]);

  const result = useMemo(() => {
    const phenotype = buildPhenotype(source.values, source.cycles);
    const response = predictOvarianResponse(
      source.values,
      source.cycles,
      phenotype.poseidon,
      phenotype.bologna,
    );
    return calculateConsortDose(
      source.id,
      source.name,
      source.values,
      source.cycles,
      phenotype,
      response,
    );
  }, [source]);

  useEffect(() => {
    saveConsortDose(result);
    logAudit({
      user: "Clinician (local session)",
      patient: source.name,
      moduleId: "consort-dose",
      moduleName: "CONSORT Starting Dose Calculator",
      action: "assessment-completed",
      version: CONSORT_CALCULATOR_VERSION,
      detail: `${consortStatusLabel[result.status]}${result.dose === null ? "" : ` · ${result.dose} IU/day`}`,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source.id, result.status, result.dose]);

  return (
    <>
      <PageHeader
        eyebrow="Stage 4 of 8 · CONSORT"
        title="CONSORT starting dose"
        description="Recombinant FSH starting dose from age, BMI, basal FSH and AFC (37.5 IU steps)."
        actions={
          <>
            <DataSourcePicker records={records} selected={selected} onSelect={setSelected} />
            <MoreActions>
              <ConsortActions result={result} />
            </MoreActions>
          </>
        }
      />

      <WorkflowStepper currentStage={4} className="my-4" />

      <ConsortSection result={result} />
      <p className="text-[11px] text-muted-foreground">
        CONSORT Calculator v{CONSORT_CALCULATOR_VERSION} · Recombinant FSH only
      </p>
    </>
  );
}
