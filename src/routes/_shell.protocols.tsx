import { useEffect, useMemo, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import {
  BookOpen,
  ClipboardList,
  Columns3,
  FileText,
  LayoutGrid,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { PageHeader } from "@/components/page-header";
import { DataSourcePicker } from "@/components/layout/data-source-picker";
import { MoreActions } from "@/components/layout/more-actions";
import { PageTabs, TabPanel } from "@/components/layout/page-tabs";
import { ClinicalSafetyBanner } from "@/components/engine/clinical-safety-banner";
import { GuidelineRecommendationsPanel } from "@/components/engine/guideline-panel";
import { derivePopulationTags } from "@/lib/engine/guideline-context";
import { Button } from "@/components/ui/button";
import { useAssessment } from "@/lib/assessment/use-assessment";
import { usePatients } from "@/lib/assessment/patients";
import { buildPhenotype } from "@/lib/engine/phenotype";
import { predictOvarianResponse } from "@/lib/engine/ovarian-response";
import { logAudit } from "@/lib/engine/audit";
import {
  PROTOCOL_ENGINE_VERSION,
  buildProtocolRecommendation,
} from "@/lib/engine/protocol-recommendation";
import {
  ProtocolActions,
  ProtocolConsiderationsCard,
  ProtocolDataSourcesCard,
  ProtocolDatabaseCard,
  ProtocolEvidenceCard,
  ProtocolIntegrationCard,
  ProtocolRecommendationCard,
  ProtocolSummaryCard,
} from "@/components/engine/protocol-recommendation-panel";
import { buildPatientContext } from "@/lib/clinical/data-mapping";
import { getConsortDose } from "@/lib/engine/consort-store";
import {
  PROTOCOL_SELECTION_VERSION,
  buildProtocolSelection,
} from "@/lib/engine/protocol-selection";
import { ProtocolSelectionSection } from "@/components/engine/protocol-selection-panel";
import { WorkflowStepper } from "@/components/workflow-stepper";

const title = "Protocol Selection Engine — IVF Ai Calc";
const description =
  "Explainable ovarian stimulation protocol framework combining phenotype, POSEIDON, Bologna and ovarian response outputs. Recommendation rules activate only after validated ESHRE and ASRM algorithms are imported.";

export const Route = createFileRoute("/_shell/protocols")({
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
  component: ProtocolsPage,
});

function ProtocolsPage() {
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

  const { result, selection } = useMemo(() => {
    const phenotype = buildPhenotype(source.values, source.cycles);
    const response = predictOvarianResponse(
      source.values,
      source.cycles,
      phenotype.poseidon,
      phenotype.bologna,
    );
    const ctx = buildPatientContext(source.values, source.cycles, response);
    return {
      result: buildProtocolRecommendation(
        source.id,
        source.name,
        source.values,
        source.cycles,
        phenotype,
        response,
      ),
      selection: buildProtocolSelection(
        source.id,
        source.name,
        source.values,
        source.cycles,
        phenotype,
        response,
        ctx,
        getConsortDose(source.id)?.dose ?? null,
      ),
    };
  }, [source]);

  useEffect(() => {
    logAudit({
      user: "Clinician (local session)",
      patient: source.name,
      moduleId: "protocol-selection",
      moduleName: "Protocol Selection Engine",
      action: "assessment-completed",
      version: PROTOCOL_SELECTION_VERSION,
      detail: `Evidence review opened · ${selection.options.length} protocol option(s) reviewed · no recommendation, gonadotropin or dose produced · CONSORT ${selection.consortFirewall.status}`,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source.id, selection.options.length]);

  const guidelinePopulations = useMemo(() => {
    const ph = buildPhenotype(source.values, source.cycles);
    const resp = predictOvarianResponse(source.values, source.cycles, ph.poseidon, ph.bologna);
    return derivePopulationTags(ph, resp, source.values);
  }, [source]);

  return (
    <>
      <PageHeader
        eyebrow="Stage 3 of 8"
        title="Protocol selection"
        description="Stimulation protocol options reviewed against the patient's phenotype and previous response."
        actions={
          <>
            <DataSourcePicker records={records} selected={selected} onSelect={setSelected} />
            <MoreActions>
              <ProtocolActions result={result} />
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

      <WorkflowStepper currentStage={3} className="my-4" />

      <PageTabs
        tabs={[
          { id: "overview", label: "Overview", icon: LayoutGrid },
          { id: "options", label: "Options", icon: Columns3, badge: selection.options.length },
          { id: "patient", label: "Patient data", icon: UserRound },
          { id: "evidence", label: "Evidence", icon: BookOpen },
          { id: "decision", label: "Decision", icon: ShieldCheck },
        ]}
      >
        <TabPanel id="overview">
          <ClinicalSafetyBanner />
          <ProtocolRecommendationCard result={result} />
          <ProtocolSummaryCard result={result} />
        </TabPanel>

        <ProtocolSelectionSection result={selection} />

        <TabPanel id="options">
          <ProtocolDatabaseCard />
        </TabPanel>

        <TabPanel id="patient">
          <div className="grid items-start gap-5 xl:grid-cols-2">
            <ProtocolConsiderationsCard result={result} />
            <ProtocolDataSourcesCard result={result} />
          </div>
        </TabPanel>

        <TabPanel id="evidence">
          <GuidelineRecommendationsPanel
            module="protocol-recommendation"
            populations={guidelinePopulations}
          />
          <div className="grid items-start gap-5 xl:grid-cols-2">
            <ProtocolEvidenceCard ids={result.recommendation.evidenceSource} />
            <ProtocolIntegrationCard />
          </div>
          <p className="text-[11px] text-muted-foreground">
            Protocol Selection v{PROTOCOL_SELECTION_VERSION} · Protocol Engine v
            {PROTOCOL_ENGINE_VERSION} · Evidence review only
          </p>
        </TabPanel>
      </PageTabs>
    </>
  );
}
