import { useEffect, useMemo, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import {
  BookOpen,
  ClipboardList,
  Columns3,
  FileText,
  LayoutGrid,
  ShieldCheck,
  Stethoscope,
  UserRound,
} from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { MoreActions } from "@/components/layout/more-actions";
import { PageTabs, TabPanel } from "@/components/layout/page-tabs";
import { ClinicalSafetyBanner } from "@/components/engine/clinical-safety-banner";
import { DataSourcePicker } from "@/components/layout/data-source-picker";
import { WorkflowStepper } from "@/components/workflow-stepper";
import { GuidelineRecommendationsPanel } from "@/components/engine/guideline-panel";
import { derivePopulationTags } from "@/lib/engine/guideline-context";
import { Button } from "@/components/ui/button";
import { useAssessment } from "@/lib/assessment/use-assessment";
import { usePatients } from "@/lib/assessment/patients";
import { buildPhenotype } from "@/lib/engine/phenotype";
import { predictOvarianResponse } from "@/lib/engine/ovarian-response";
import { buildProtocolRecommendation } from "@/lib/engine/protocol-recommendation";
import { logAudit } from "@/lib/engine/audit";
import {
  GONADOTROPIN_ENGINE_VERSION,
  buildGonadotropinSelection,
} from "@/lib/engine/gonadotropin-selection";
import {
  GonadotropinActions,
  GonadotropinSelectionSection,
} from "@/components/engine/gonadotropin-panel";
import {
  GONADOTROPIN_EVIDENCE_VERSION,
  buildGonadotropinEvidenceReview,
} from "@/lib/engine/gonadotropin-evidence";
import { GonadotropinEvidenceSection } from "@/components/engine/gonadotropin-evidence-panel";
import { getProtocolDecision, protocolDecisionLabel } from "@/lib/engine/protocol-decision-store";
import { getConsortDose } from "@/lib/engine/consort-store";

const title = "Gonadotropin Selection Engine — IVF Ai Calc";
const description =
  "Medication selection framework organising recombinant FSH, urinary FSH, highly purified hMG, recombinant LH and combination preparations. Selection rules activate only after validated ESHRE and ASRM evidence is imported.";

export const Route = createFileRoute("/_shell/gonadotropins")({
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
  component: GonadotropinsPage,
});

function GonadotropinsPage() {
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
    const protocol = buildProtocolRecommendation(
      source.id,
      source.name,
      source.values,
      source.cycles,
      phenotype,
      response,
    );
    const legacy = buildGonadotropinSelection(
      source.id,
      source.name,
      source.values,
      source.cycles,
      phenotype,
      response,
      protocol,
    );
    const storedProtocolDecision = getProtocolDecision(source.id);
    const evidence = buildGonadotropinEvidenceReview(
      source.id,
      source.name,
      source.values,
      source.cycles,
      phenotype,
      response,
      {
        protocolName: storedProtocolDecision?.protocol ?? null,
        protocolEvidenceStatus: "Evidence Pending — protocol selection rules not loaded",
        protocolDecisionStatus: storedProtocolDecision
          ? protocolDecisionLabel[storedProtocolDecision.kind]
          : "No physician protocol decision recorded",
        consortDoseFromStore: getConsortDose(source.id)?.dose ?? null,
      },
    );
    return { legacy, evidence };
  }, [source]);

  useEffect(() => {
    logAudit({
      user: "Clinician (local session)",
      patient: source.name,
      moduleId: "gonadotropin-selection",
      moduleName: "Gonadotropin Selection Engine",
      action: "assessment-completed",
      version: GONADOTROPIN_EVIDENCE_VERSION,
      detail: `Evidence review opened · ${result.legacy.cycleReview.length} previous cycle(s) reviewed · selection rules not implemented · physician decision required`,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source.id, result.legacy.cycleReview.length]);

  const guidelinePopulations = useMemo(() => {
    const ph = buildPhenotype(source.values, source.cycles);
    const resp = predictOvarianResponse(source.values, source.cycles, ph.poseidon, ph.bologna);
    return derivePopulationTags(ph, resp, source.values);
  }, [source]);

  return (
    <>
      <PageHeader
        eyebrow="Stage 4 of 8 · Medication"
        title="Gonadotropin selection"
        description="Gonadotropin preparations reviewed against the patient's profile and previous cycles."
        actions={
          <>
            <DataSourcePicker records={records} selected={selected} onSelect={setSelected} />
            <MoreActions>
              <GonadotropinActions result={result.legacy} />
              <Button asChild size="sm" variant="outline">
                <Link to="/protocols">
                  <Stethoscope className="size-4" /> Return to protocol
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/assessment">
                  <UserRound className="size-4" /> Return to assessment
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/reports">
                  <FileText className="size-4" /> View report
                </Link>
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/evidence-requirements">
                  <ClipboardList className="size-4" /> Evidence requirements
                </Link>
              </Button>
            </MoreActions>
          </>
        }
      />

      <WorkflowStepper currentStage={4} className="my-4" />

      <PageTabs
        tabs={[
          { id: "overview", label: "Overview", icon: LayoutGrid },
          { id: "options", label: "Options", icon: Columns3 },
          { id: "patient", label: "Patient data", icon: UserRound },
          { id: "evidence", label: "Evidence", icon: BookOpen },
          { id: "decision", label: "Decision", icon: ShieldCheck },
        ]}
      >
        <TabPanel id="overview">
          <ClinicalSafetyBanner />
        </TabPanel>
        <GonadotropinSelectionSection result={result.legacy} />
        <GonadotropinEvidenceSection result={result.evidence} />
        <TabPanel id="evidence">
          <GuidelineRecommendationsPanel
            module="gonadotropin-selection"
            populations={guidelinePopulations}
          />
          <p className="text-[11px] text-muted-foreground">
            Gonadotropin Engine v{GONADOTROPIN_ENGINE_VERSION} · Evidence Review v
            {GONADOTROPIN_EVIDENCE_VERSION} · Evidence review only — no dose
          </p>
        </TabPanel>
      </PageTabs>
    </>
  );
}
