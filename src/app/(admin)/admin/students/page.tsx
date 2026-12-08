"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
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
import { Input } from "@/components/ui/input";
import { getStudents, getStudentRequests } from "./actions";
import { Search } from "lucide-react";
import { formatEnumValue } from "@/lib/utils";

export default function AdminStudentsPage() {
  const [search, setSearch] = useState("");
  const id = useSearchParams().get("student");
  const requests = useQuery({
    queryKey: ["student-requests", id],
    queryFn: () => getStudentRequests(id!),
    enabled: !!id,
  });
  const {
    data: students,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ["students"],
    queryFn: getStudents,
  });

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

  if (isError)
    return (
      <button onClick={() => refetch()}>
        Could not load directory · Retry
      </button>
    );
  const filteredStudents = (students ?? []).filter((s) => {
    if (id) return s.id === id;
    if (!search) return true;
    const searchLower = search.toLowerCase();
    return (
      s.fullName.toLowerCase().includes(searchLower) ||
      s.studentNumber.toLowerCase().includes(searchLower) ||
      s.user.email.toLowerCase().includes(searchLower)
    );
  });

  return (
    <div className="container mx-auto py-10">
      <h1 className="text-2xl font-bold tracking-tight mb-6">
        Student directory
      </h1>

      <div className="flex flex-col sm:flex-row gap-4 mb-6">
        {id ? (
          <Link href="/admin/students" className="underline">
            All students
          </Link>
        ) : (
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, student number, or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
        )}
      </div>

      <div className="rounded-lg border bg-card text-card-foreground shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Full Name</TableHead>
              <TableHead>Student Number</TableHead>
              <TableHead>Course</TableHead>
              <TableHead>Year Level</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Profile Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {!filteredStudents || filteredStudents.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={6}
                  className="h-24 text-center text-muted-foreground"
                >
                  No students found.
                </TableCell>
              </TableRow>
            ) : (
              filteredStudents.map((student) => {
                return (
                  <TableRow key={student.id}>
                    <TableCell className="font-medium">
                      <Link
                        className="underline"
                        href={`/admin/students?student=${student.id}`}
                      >
                        {student.fullName}
                      </Link>
                    </TableCell>
                    <TableCell>{student.studentNumber}</TableCell>
                    <TableCell>{student.course}</TableCell>
                    <TableCell>{formatEnumValue(student.yearLevel)}</TableCell>
                    <TableCell>{student.user.email}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          student.isProfileComplete ? "default" : "outline"
                        }
                      >
                        {student.isProfileComplete ? "Complete" : "Incomplete"}
                      </Badge>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
      {id && filteredStudents.length > 0 && (
        <section className="mt-6 space-y-2">
          <h2 className="font-semibold">Document requests</h2>
          {requests.isError ? (
            <button onClick={() => requests.refetch()}>
              Could not load requests · Retry
            </button>
          ) : requests.isLoading ? (
            "Loading requests…"
          ) : !requests.data?.length ? (
            "No requests yet."
          ) : (
            requests.data.map((r) => (
              <Link
                className="block underline"
                key={r.id}
                href={`/admin/requests?request=${r.id}`}
              >
                {r.referenceNumber} · {r.status}
              </Link>
            ))
          )}
        </section>
      )}
    </div>
  );
}
