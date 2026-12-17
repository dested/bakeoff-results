/** Each person's first screen: what to do first, by role. */
import { useData, useRefresh } from "../../api";
import { useOffice } from "../../context";
import { Adjuster } from "./adjuster";
import { Supervisor } from "./supervisor";
import { Intake } from "./intake";
import { Auditor } from "./auditor";

export function Morning() {
  const { user } = useOffice();
  const { data, error, reload } = useData<any>("/api/morning");
  useRefresh(reload);
  if (error) return <div className="page">{error.message}</div>;
  if (!data) return <div className="page" />;
  if (user.role === "ADJUSTER") return <Adjuster data={data} />;
  if (user.role === "SUPERVISOR") return <Supervisor data={data} />;
  if (user.role === "INTAKE") return <Intake data={data} />;
  return <Auditor data={data} />;
}
