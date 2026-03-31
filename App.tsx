import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { RoleSelectionPage } from "./pages/RoleSelectionPage";
import { StudentPlaceholder } from "./pages/student/StudentPlaceholder";
import { TeacherPlaceholder } from "./pages/teacher/TeacherPlaceholder";
import { ParentPlaceholder } from "./pages/parent/ParentPlaceholder";
import { AdminPlaceholder } from "./pages/admin/AdminPlaceholder";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<RoleSelectionPage />} />
        <Route path="/student" element={<StudentPlaceholder />} />
        <Route path="/teacher" element={<TeacherPlaceholder />} />
        <Route path="/parent" element={<ParentPlaceholder />} />
        <Route path="/admin" element={<AdminPlaceholder />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

