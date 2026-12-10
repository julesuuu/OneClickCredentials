import { DocumentTypesManager } from "./DocumentTypesManager";
import { listDocumentTypes } from "./data";

export default async function DocumentTypesPage() {
  const documentTypes = await listDocumentTypes();

  return <DocumentTypesManager documentTypes={documentTypes} />;
}
