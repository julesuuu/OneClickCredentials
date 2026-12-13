"use client";

import * as React from "react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { getDocumentTypes, createDocumentType, updateDocumentType, deleteDocumentType, toggleDocumentTypeActive } from "./actions";
import { toast } from "sonner";
import { Plus, Edit, Trash2, FileText, Loader2 } from "lucide-react";

interface DocumentType {
  id: string;
  name: string;
  description: string | null;
  price: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const PRICE_FORMATTER = new Intl.NumberFormat("en-PH", {
  style: "currency",
  currency: "PHP",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

// Focus Cancel instead of the destructive action when the delete
// confirmation opens, so an accidental Enter/Space cannot delete.
function focusCancelOnOpen(event: {
  preventDefault: () => void;
  target: unknown;
}) {
  event.preventDefault();
  const target = event.target as HTMLElement | null;
  target
    ?.closest('[data-slot="alert-dialog-content"]')
    ?.querySelector<HTMLButtonElement>('[data-slot="alert-dialog-cancel"]')
    ?.focus();
}

interface DocumentTypesManagerProps {
  documentTypes: DocumentType[];
}

export function DocumentTypesManager({ documentTypes: initialData }: DocumentTypesManagerProps) {
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = React.useState(false);
  const [editingType, setEditingType] = React.useState<DocumentType | null>(null);
  const [deletingType, setDeletingType] = React.useState<DocumentType | null>(null);
  const [formData, setFormData] = React.useState({
    name: "",
    description: "",
    price: "",
    isActive: true,
  });

  const { data: documentTypes, isLoading } = useQuery({
    queryKey: ["documentTypes"],
    queryFn: async () => {
      const data = await getDocumentTypes();
      return data.map((item): DocumentType => ({
        id: item.id,
        name: item.name,
        description: item.description,
        price: item.price,
        isActive: item.isActive,
        createdAt: item.createdAt,
        updatedAt: item.updatedAt,
      }));
    },
    initialData,
  });

  const createMutation = useMutation({
    mutationFn: createDocumentType,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documentTypes"] });
      setIsOpen(false);
      resetForm();
      toast.success("Document type created");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const updateMutation = useMutation({
    mutationFn: updateDocumentType,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documentTypes"] });
      setEditingType(null);
      resetForm();
      toast.success("Document type updated");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteDocumentType,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documentTypes"] });
      setDeletingType(null);
      toast.success("Document type deleted");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => toggleDocumentTypeActive(id, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["documentTypes"] });
      toast.success("Status updated");
    },
    onError: (error: Error) => {
      toast.error(error.message);
    },
  });

  const resetForm = () => {
    setFormData({ name: "", description: "", price: "", isActive: true });
  };

  const openEdit = (type: DocumentType) => {
    setEditingType(type);
    setFormData({
      name: type.name,
      description: type.description || "",
      price: type.price.toString(),
      isActive: type.isActive,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const form = new FormData();
    form.append("name", formData.name);
    form.append("description", formData.description);
    form.append("price", formData.price);
    form.append("isActive", formData.isActive.toString());

    if (editingType) {
      form.append("id", editingType.id);
      updateMutation.mutate(form);
    } else {
      createMutation.mutate(form);
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  if (isLoading) {
    return (
      <div className="container mx-auto py-10 space-y-6">
        <Skeleton className="h-8 w-48" />
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto space-y-6 py-6 sm:py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Document types
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage available document types for requests
          </p>
        </div>
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogTrigger asChild>
            <Button
              size="sm"
              className="min-h-11 w-full sm:min-h-8 sm:w-auto"
              onClick={resetForm}
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Document Type
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Document Type</DialogTitle>
              <DialogDescription>Create a new document type that students can request</DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g., Transcript of Records"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Optional description..."
                  rows={3}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="price">Price (₱)</Label>
                <Input
                  id="price"
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  placeholder="0.00"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="isActive">Status</Label>
                <Select
                  value={formData.isActive ? "active" : "inactive"}
                  onValueChange={(val) => setFormData({ ...formData, isActive: val === "active" })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Create
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {documentTypes.length === 0 ? (
        <Card>
          <CardContent className="pt-6 text-center py-10">
            <FileText className="mx-auto h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold">No Document Types</h3>
            <p className="text-muted-foreground mt-2">Create your first document type to get started.</p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="space-y-3 lg:hidden">
            {documentTypes.map((type) => (
              <Card key={type.id}>
                <CardContent className="space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="font-medium break-words">{type.name}</h2>
                      {type.description && (
                        <p className="mt-1 text-sm text-muted-foreground break-words">
                          {type.description}
                        </p>
                      )}
                    </div>
                    <Badge
                      variant={type.isActive ? "default" : "secondary"}
                      className="shrink-0"
                    >
                      {type.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-t pt-3">
                    <span className="font-mono text-sm tabular-nums">
                      {PRICE_FORMATTER.format(type.price)}
                    </span>
                    <div className="flex gap-1.5">
                      <Button
                        variant="outline"
                        size="sm"
                        className="min-h-11 min-w-11"
                        aria-label={`Edit ${type.name}`}
                        onClick={() => openEdit(type)}
                      >
                        <Edit className="h-4 w-4" aria-hidden="true" />
                      </Button>
                      <Button
                        variant={type.isActive ? "secondary" : "default"}
                        size="sm"
                        className="min-h-11"
                        onClick={() =>
                          toggleMutation.mutate({
                            id: type.id,
                            isActive: !type.isActive,
                          })
                        }
                        disabled={toggleMutation.isPending}
                      >
                        {type.isActive ? "Disable" : "Enable"}
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        className="min-h-11 min-w-11"
                        aria-label={`Delete ${type.name}`}
                        onClick={() => setDeletingType(type)}
                        disabled={deleteMutation.isPending}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <Card className="hidden lg:block">
            <CardContent className="p-0">
              <Table className="table-fixed">
                <TableHeader className="bg-muted/50">
                  <TableRow>
                    <TableHead className="w-[22%]">Name</TableHead>
                    <TableHead className="w-[34%]">Description</TableHead>
                    <TableHead className="w-[14%] text-right">Price</TableHead>
                    <TableHead className="w-[12%]">Status</TableHead>
                    <TableHead className="w-[18%] text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {documentTypes.map((type) => (
                    <TableRow key={type.id}>
                      <TableCell className="max-w-64 font-medium whitespace-normal break-words">
                        {type.name}
                      </TableCell>
                      <TableCell className="max-w-80 text-muted-foreground whitespace-normal break-words">
                        {type.description || "-"}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">
                        {PRICE_FORMATTER.format(type.price)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={type.isActive ? "default" : "secondary"}
                        >
                          {type.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            className="min-h-11 min-w-11 lg:min-h-8 lg:min-w-8"
                            aria-label={`Edit ${type.name}`}
                            onClick={() => openEdit(type)}
                          >
                            <Edit className="h-4 w-4" aria-hidden="true" />
                          </Button>
                          <Button
                            variant={type.isActive ? "secondary" : "default"}
                            size="sm"
                            className="min-h-11 lg:min-h-8"
                            onClick={() =>
                              toggleMutation.mutate({
                                id: type.id,
                                isActive: !type.isActive,
                              })
                            }
                            disabled={toggleMutation.isPending}
                          >
                            {type.isActive ? "Disable" : "Enable"}
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            className="min-h-11 min-w-11 lg:min-h-8 lg:min-w-8"
                            aria-label={`Delete ${type.name}`}
                            onClick={() => setDeletingType(type)}
                            disabled={deleteMutation.isPending}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}

      <Dialog open={!!editingType} onOpenChange={(open) => !open && setEditingType(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Document Type</DialogTitle>
            <DialogDescription>Update the document type details</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="edit-name">Name</Label>
              <Input
                id="edit-name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-description">Description</Label>
              <Textarea
                id="edit-description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={3}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-price">Price (₱)</Label>
              <Input
                id="edit-price"
                type="number"
                step="0.01"
                min="0"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                required
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="edit-isActive">Active</Label>
              <Switch
                id="edit-isActive"
                checked={formData.isActive}
                onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditingType(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Save Changes
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!deletingType}
        onOpenChange={(open) => {
          if (!open && deleteMutation.isPending) return;
          if (!open) setDeletingType(null);
        }}
      >
        <AlertDialogContent onOpenAutoFocus={focusCancelOnOpen}>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this document type?</AlertDialogTitle>
            <AlertDialogDescription>
              &ldquo;{deletingType?.name}&rdquo; will be permanently deleted
              and will no longer be available for new requests. This cannot
              be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deleteMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (deletingType) {
                  deleteMutation.mutate(deletingType.id);
                }
              }}
            >
              {deleteMutation.isPending && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {deleteMutation.isPending ? "Deleting…" : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}