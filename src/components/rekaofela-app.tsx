import { RekaofelaAppView } from "@/components/rekaofela-app-view";
import { useRekaofelaController } from "@/components/rekaofela-controller";

export function RekaofelaApp() {
  const app = useRekaofelaController();
  return <RekaofelaAppView app={app} />;
}
