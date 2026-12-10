"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  ArrowUpDown,
  FileText,
  Pencil,
  Plus,
  RotateCw,
  Search,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { getDocumentTypes, toggleDocumentTypeActive } from "./actions";
import { DeleteDocumentTypeDialog } from "./DeleteDocumentTypeDialog";
import { DocumentTypeFormDialog } from "./DocumentTypeFormDialog";
import { Price } from "./price";
import { type DocumentTypeRow } from "./types";
type SortKey = "name" | "price" | "updatedAt";
type StatusFilter = "all" | "active" | "inactive";

interface DocumentTypesManagerProps {
  documentTypes: DocumentTypeRow[];
}

export function DocumentTypesManager({
  documentTypes: initialData,
}: DocumentTypesManagerProps) {
  const queryClient = useQueryClient();
  const [formOpen, setFormOpen] = React.useState(false);
  const [editingType, setEditingType] = React.useState<DocumentTypeRow | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] =
    React.useState<DocumentTypeRow | null>(null);
  const [query, setQuery] = React.useState("");
  const [status, setStatus] = React.useState<StatusFilter>("all");
  const [sort, setSort] = React.useState<{ key: SortKey; dir: "asc" | "desc" }>(
    { key: "name", dir: "asc" },
  );

  const {
    data: documentTypes = initialData,
    isError,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["documentTypes"],
    queryFn: () => getDocumentTypes(),
    initialData,
  });

  const toggleMutation = useMutation({
    mutationFn: ({
      id,
      isActive,
    }: {
      id: string;
      name: string;
      isActive: boolean;
    }) => toggleDocumentTypeActive(id, isActive),
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: ["documentTypes"] });
      const previous = queryClient.getQueryData<DocumentTypeRow[]>([
        "documentTypes",
      ]);

      // Flip the switch immediately so the row never snaps back while the
      // server action is in flight.
      queryClient.setQueryData<DocumentTypeRow[]>(
        ["documentTypes"],
        (rows) =>
          rows?.map((row) =>
            row.id === variables.id
              ? { ...row, isActive: variables.isActive }
              : row,
          ),
      );

      return { previous };
    },
    onError: (error: Error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(["documentTypes"], context.previous);
      }
      toast.error(error.message);
    },
    onSuccess: (result, variables, context) => {
      if (!result.success) {
        if (context?.previous) {
          queryClient.setQueryData(["documentTypes"], context.previous);
        }
        toast.error(result.error);
        return;
      }

      queryClient.invalidateQueries({ queryKey: ["documentTypes"] });
      toast.success(
        variables.isActive
          ? `${variables.name} is active — students can request it`
          : `${variables.name} is inactive — hidden from new requests`,
      );
    },
  });

  const activeCount = documentTypes.filter((type) => type.isActive).length;

  const visibleTypes = React.useMemo(() => {
    const needle = query.trim().toLowerCase();

    return documentTypes
      .filter((type) => {
        if (status === "active" && !type.isActive) return false;
        if (status === "inactive" && type.isActive) return false;
        if (!needle) return true;
        return (
          type.name.toLowerCase().includes(needle) ||
          (type.description ?? "").toLowerCase().includes(needle)
        );
      })
      .sort((a, b) => {
        const direction = sort.dir === "asc" ? 1 : -1;

        if (sort.key === "price") {
          return (a.price - b.price) * direction;
        }

        if (sort.key === "updatedAt") {
          return (
            (new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime()) *
            direction
          );
        }

        return a.name.localeCompare(b.name) * direction;
      });
  }, [documentTypes, query, sort, status]);

  const handleSort = (key: SortKey) => {
    setSort((current) =>
      current.key === key
        ? { key, dir: current.dir === "asc" ? "desc" : "asc" }
        : { key, dir: key === "updatedAt" ? "desc" : "asc" },
    );
  };

  const openCreate = () => {
    setEditingType(null);
    setFormOpen(true);
  };

  const openEdit = (type: DocumentTypeRow) => {
    setEditingType(type);
    setFormOpen(true);
  };

  const isFiltered = query.trim().length > 0 || status !== "all";

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Document types</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {documentTypes.length}{" "}
            {documentTypes.length === 1 ? "type" : "types"} · {activeCount}{" "}
            active · prices are per copy
          </p>
        </div>
        <Button onClick={openCreate} className="w-full sm:w-auto">
          <Plus className="size-4" aria-hidden="true" />
          Add document type
        </Button>
      </div>

      {documentTypes.length > 0 && activeCount === 0 ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm"
        >
          <TriangleAlert
            className="mt-0.5 size-4 shrink-0 text-destructive"
            aria-hidden="true"
          />
          <p>
            <span className="font-medium">No document type is active.</span>{" "}
            Students cannot submit a request until at least one is active.
          </p>
        </div>
      ) : null}

      {isError ? (
        <Card>
          <CardContent className="flex flex-col items-start gap-3 py-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="font-medium">Could not load document types</p>
              <p className="text-sm text-muted-foreground">
                The catalogue may have changed. Try again.
              </p>
            </div>
            <Button
              variant="outline"
              onClick={() => refetch()}
              disabled={isFetching}
            >
              <RotateCw
                className={cn("size-4", isFetching && "animate-spin")}
                aria-hidden="true"
              />
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : null}

      {documentTypes.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center py-12 text-center">
            <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-muted">
              <FileText
                className="size-5 text-muted-foreground"
                aria-hidden="true"
              />
            </div>
            <h2 className="text-base font-semibold">
              No document types yet
            </h2>
            <p className="mt-1 max-w-sm text-sm text-muted-foreground">
              Add the documents your registrar issues so students can request
              them and know what each copy costs.
            </p>
            <Button onClick={openCreate} className="mt-5">
              <Plus className="size-4" aria-hidden="true" />
              Add document type
            </Button>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search document types"
                aria-label="Search document types"
                className="pl-9"
              />
            </div>
            <Select
              value={status}
              onValueChange={(value) => setStatus(value as StatusFilter)}
            >
              <SelectTrigger
                className="w-full min-h-11 sm:min-h-8 sm:w-40"
                aria-label="Filter by status"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="active">Active only</SelectItem>
                <SelectItem value="inactive">Inactive only</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <p aria-live="polite" className="sr-only">
            {isFiltered
              ? `${visibleTypes.length} of ${documentTypes.length} document types match`
              : ""}
          </p>

          {visibleTypes.length === 0 ? (
            <Card>
              <CardContent className="py-10 text-center">
                <p className="font-medium">No document type matches</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {isFiltered
                    ? "Clear the search or status filter to see the full catalogue."
                    : "Nothing to show yet."}
                </p>
                <Button
                  variant="outline"
                  className="mt-4"
                  onClick={() => {
                    setQuery("");
                    setStatus("all");
                  }}
                >
                  Clear filters
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* Wide: the register's dense table */}
              <Card className="hidden lg:block">
                <CardContent className="p-0">
                  <Table>
                    <caption className="sr-only">
                      Document types, the price per copy, whether students can
                      request each one, and how many requests use it
                    </caption>
                    <TableHeader>
                      <TableRow>
                        <SortableHead
                          label="Name"
                          sortKey="name"
                          sort={sort}
                          onSort={handleSort}
                        />
                        <TableHead
                          scope="col"
                          className="hidden max-w-[32rem] xl:table-cell"
                        >
                          Student description
                        </TableHead>
                        <SortableHead
                          label="Price / copy"
                          sortKey="price"
                          sort={sort}
                          onSort={handleSort}
                          className="text-right"
                        />
                        <TableHead scope="col">Offered</TableHead>
                        <TableHead scope="col" className="hidden xl:table-cell">
                          Updated
                        </TableHead>
                        <TableHead scope="col" className="text-right">
                          Actions
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {visibleTypes.map((type) => {
                        const pending =
                          toggleMutation.isPending &&
                          toggleMutation.variables?.id === type.id;

                        return (
                          <TableRow key={type.id}>
                            <TableCell className="font-medium">
                              <span className="flex items-center gap-2">
                                {type.name}
                                {type.requestCount > 0 ? (
                                  <span className="text-xs text-muted-foreground">
                                    <span aria-hidden="true">·</span>{" "}
                                    <span className="font-mono tabular-nums">
                                      {type.requestCount}
                                    </span>{" "}
                                    {type.requestCount === 1
                                      ? "request"
                                      : "requests"}
                                  </span>
                                ) : null}
                              </span>
                            </TableCell>
                            <TableCell className="hidden max-w-[32rem] text-muted-foreground xl:table-cell">
                              <span className="line-clamp-2">
                                {type.description || "—"}
                              </span>
                            </TableCell>
                            <TableCell className="text-right">
                              <Price value={type.price} />
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Switch
                                  checked={type.isActive}
                                  disabled={pending}
                                  onCheckedChange={(checked) =>
                                    toggleMutation.mutate({
                                      id: type.id,
                                      name: type.name,
                                      isActive: checked,
                                    })
                                  }
                                  aria-label={`Offer ${type.name} to students`}
                                  className="data-checked:bg-foreground! after:-inset-y-3.5"
                                />
                                <span
                                  className={cn(
                                    "text-sm",
                                    type.isActive
                                      ? "text-foreground"
                                      : "text-muted-foreground",
                                  )}
                                >
                                  {type.isActive ? "Active" : "Inactive"}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell className="hidden font-mono text-xs tabular-nums text-muted-foreground xl:table-cell">
                              {format(new Date(type.updatedAt), "d MMM yyyy")}
                            </TableCell>
                            <TableCell>
                              <div className="flex items-center justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  className="size-11 sm:size-7"
                                  onClick={() => openEdit(type)}
                                  aria-label={`Edit ${type.name}`}
                                  title={`Edit ${type.name}`}
                                >
                                  <Pencil className="size-4" aria-hidden="true" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  className="size-11 text-muted-foreground hover:bg-destructive/10 hover:text-destructive sm:size-7"
                                  onClick={() => setDeleteTarget(type)}
                                  aria-label={`Delete ${type.name}`}
                                  title={`Delete ${type.name}`}
                                >
                                  <Trash2 className="size-4" aria-hidden="true" />
                                </Button>
                              </div>
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              {/* Narrow: one card per type, so the name never leaves the screen */}
              <div className="space-y-3 lg:hidden">
                {visibleTypes.map((type) => {
                  const pending =
                    toggleMutation.isPending &&
                    toggleMutation.variables?.id === type.id;

                  return (
                    <Card key={type.id}>
                      <CardContent className="space-y-3 py-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <h2 className="truncate text-sm font-semibold">
                              {type.name}
                            </h2>
                            <p className="mt-0.5 text-sm text-muted-foreground">
                              <Price value={type.price} />{" "}
                              <span className="font-sans">/ copy</span>
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <Switch
                              checked={type.isActive}
                              disabled={pending}
                              onCheckedChange={(checked) =>
                                toggleMutation.mutate({
                                  id: type.id,
                                  name: type.name,
                                  isActive: checked,
                                })
                              }
                              aria-label={`Offer ${type.name} to students`}
                              className="data-checked:bg-foreground! after:-inset-y-3.5"
                            />
                            <span
                              className={cn(
                                "text-sm",
                                type.isActive
                                  ? "text-foreground"
                                  : "text-muted-foreground",
                              )}
                            >
                              {type.isActive ? "Active" : "Inactive"}
                            </span>
                          </div>
                        </div>

                        {type.description ? (
                          <p className="line-clamp-2 text-sm text-muted-foreground">
                            {type.description}
                          </p>
                        ) : null}

                        <div className="flex items-center justify-between gap-2 border-t pt-3">
                          <p className="text-xs text-muted-foreground">
                            {type.requestCount === 0
                              ? "No requests yet"
                              : `${type.requestCount} ${
                                  type.requestCount === 1
                                    ? "request"
                                    : "requests"
                                }`}
                          </p>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              className="min-h-11"
                              onClick={() => openEdit(type)}
                            >
                              <Pencil className="size-3.5" aria-hidden="true" />
                              Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              className="size-11 text-destructive hover:bg-destructive/10 hover:text-destructive"
                              onClick={() => setDeleteTarget(type)}
                              aria-label={`Delete ${type.name}`}
                            >
                              <Trash2 className="size-4" aria-hidden="true" />
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}

      <DocumentTypeFormDialog
        open={formOpen}
        onOpenChange={(open) => {
          setFormOpen(open);
          if (!open) setEditingType(null);
        }}
        documentType={editingType}
      />

      <DeleteDocumentTypeDialog
        documentType={deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      />
    </div>
  );
}

function SortableHead({
  label,
  sortKey,
  sort,
  onSort,
  className,
}: {
  label: string;
  sortKey: SortKey;
  sort: { key: SortKey; dir: "asc" | "desc" };
  onSort: (key: SortKey) => void;
  className?: string;
}) {
  const isActive = sort.key === sortKey;

  return (
    <TableHead
      scope="col"
      aria-sort={
        isActive ? (sort.dir === "asc" ? "ascending" : "descending") : "none"
      }
      className={className}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className="-mx-1 inline-flex min-h-8 items-center gap-1 rounded-md px-1 font-medium text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        {label}
        <ArrowUpDown
          className={cn(
            "size-3",
            isActive ? "text-foreground" : "text-muted-foreground/60",
          )}
          aria-hidden="true"
        />
      </button>
    </TableHead>
  );
}
