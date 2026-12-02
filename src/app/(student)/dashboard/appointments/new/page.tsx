import { getEligibleRequests } from "../actions";
import { EligibleRequestChooser } from "./EligibleRequestChooser";

export default async function NewAppointmentPage() {
  const requests = await getEligibleRequests();
  return <EligibleRequestChooser requests={requests} />;
}
