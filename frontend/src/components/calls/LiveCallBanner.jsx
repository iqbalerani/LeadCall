import { PhoneOff } from "lucide-react";
import useStore from "../../store/useStore";
import Button from "../shared/Button";

export default function LiveCallBanner() {
  const activeCall = useStore((state) => state.activeCall);
  if (!activeCall) return null;

  return (
    <div className="glass-panel flex flex-col gap-4 rounded-[28px] border border-red-400/20 bg-red-500/10 p-5 md:flex-row md:items-center md:justify-between">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 rounded-full bg-red-500/15 px-4 py-2 text-sm font-semibold text-red-200">
          <span className="h-3 w-3 animate-pulse rounded-full bg-red-400" />
          LIVE
        </div>
        <div>
          <p className="font-semibold">AI call in progress</p>
          <p className="text-sm text-slate-300">Call ID {activeCall.id}</p>
        </div>
      </div>
      <Button className="bg-red-500 hover:bg-red-400">
        <PhoneOff size={16} />
      </Button>
    </div>
  );
}

