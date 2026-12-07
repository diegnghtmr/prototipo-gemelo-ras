import { MessageList, PipelineSummary, ServiceStatus } from "@/features/ingest";

/** UI-002 Ingesta: ¿llegan los datos, cuántos y cuáles se rechazaron? */
export function IngestView() {
  return (
    <div className="mx-auto flex max-w-[1440px] flex-col gap-8 px-4 py-5 sm:px-6">
      <PipelineSummary />
      <div className="grid grid-cols-1 gap-8 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <MessageList />
        <ServiceStatus />
      </div>
    </div>
  );
}
