import { FitTile } from "@/console/panel-board";
import { ConsoleProvider, useConsole } from "@/console/state";
import { VfoPanel } from "@/console/vfo-panel";
import { APP_LOGO, APP_VERSION } from "@shared/brand";
import { useEffect, useState } from "react";

export default function VfoDisplay() {
  return (
    <ConsoleProvider active>
      <VfoDisplayInner />
    </ConsoleProvider>
  );
}

type HdmiMeta = {
  callsign: string;
  ip: string;
  hostname: string;
  mmdvmOn: boolean;
  hardware: string;
};

function VfoDisplayInner() {
  const { tx } = useConsole();
  const [ready, setReady] = useState(false);
  const [meta, setMeta] = useState<HdmiMeta>({
    callsign: "",
    ip: "",
    hostname: "",
    mmdvmOn: false,
    hardware: "",
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && (e.key === "x" || e.key === "X")) {
        e.preventDefault();
        void fetch("/api/vfo-display/exit", { method: "POST" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const pull = async () => {
      try {
        const [mmdvm, net, host] = await Promise.all([
          fetch("/api/mmdvm").then((r) => r.json()),
          fetch("/api/net").then((r) => r.json()),
          fetch("/api/host").then((r) => r.json()),
        ]);
        if (cancelled) return;
        setMeta({
          callsign: typeof mmdvm?.callsign === "string" ? mmdvm.callsign : "",
          mmdvmOn: Boolean(mmdvm?.hostRunning),
          ip:
            (typeof net?.liveIp === "string" && net.liveIp) ||
            (typeof net?.ip === "string" ? net.ip : ""),
          hostname:
            (typeof net?.liveHostname === "string" && net.liveHostname) ||
            (typeof net?.hostname === "string" ? net.hostname : ""),
          hardware: typeof host?.hardware === "string" ? host.hardware : "",
        });
        setReady(true);
      } catch {
        if (!cancelled) setReady(true);
      }
    };
    void pull();
    const id = window.setInterval(() => void pull(), 8000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, []);

  return (
    <div className="console flex h-screen cursor-none flex-col bg-[#071018] text-[#e8eef4]">
      <header className="flex shrink-0 items-center justify-between gap-4 border-b border-[rgba(79,195,247,0.14)] px-5 py-3 md:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <img src={APP_LOGO} alt="" className="size-10 shrink-0 object-contain" />
          <div className="min-w-0">
            <p className="font-['IBM_Plex_Mono'] text-[11px] font-semibold tracking-[0.28em] text-[#4fc3f7]">
              {tx("brand")}
            </p>
            <p className="truncate font-['IBM_Plex_Mono'] text-lg font-semibold text-[#e8eef4]">
              {meta.callsign || "—"}
            </p>
          </div>
        </div>
        <HdmiBadges meta={meta} tx={tx} />
      </header>
      <div className="min-h-0 flex-1 p-4 md:p-8">
        <div className="flex h-full flex-col overflow-hidden rounded-xl border border-[rgba(79,195,247,0.14)] bg-[#0b1520] p-5 pt-6">
          {!ready ? (
            <div className="grid flex-1 place-items-center font-['IBM_Plex_Mono'] text-sm text-[#8ea0b3]">
              {tx("hdmiBootWait")}
            </div>
          ) : (
            <FitTile>
              <VfoPanel hdmiKiosk />
            </FitTile>
          )}
        </div>
      </div>
      <footer className="flex shrink-0 items-center justify-between gap-4 border-t border-[rgba(79,195,247,0.12)] px-5 py-3 font-['IBM_Plex_Mono'] text-sm text-[#8ea0b3] md:px-8">
        <span>
          {tx("brand")} · v{APP_VERSION}
        </span>
        <span className="text-[#4fc3f7]">{tx("vfoHdmiExit")}</span>
      </footer>
    </div>
  );
}

function HdmiBadges({
  meta,
  tx,
}: {
  meta: HdmiMeta;
  tx: (key: import("@/console/i18n").I18nKey) => string;
}) {
  const chips: string[] = [];
  if (meta.ip) chips.push(meta.ip);
  if (meta.hostname) chips.push(meta.hostname);
  if (meta.hardware) chips.push(meta.hardware);
  if (meta.mmdvmOn) chips.push(tx("hdmiMmdvmOn"));
  if (chips.length === 0) return null;
  return (
    <div className="flex max-w-[55%] flex-wrap justify-end gap-1.5">
      {chips.map((label) => (
        <span
          key={label}
          className="rounded border border-[rgba(79,195,247,0.28)] bg-[#0b1520] px-2 py-0.5 font-['IBM_Plex_Mono'] text-[10px] text-[#8ea0b3]"
        >
          {label}
        </span>
      ))}
    </div>
  );
}