"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import {
  Bot,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";
import { addToast } from "@heroui/toast";

import api from "@/config/axiosInstance";
import useApiService from "@/config/useApi";
import type { BlogPage, BlogPost } from "@/types/Blog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarTrigger } from "@/components/ui/sidebar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";

const PAGE_SIZE = 10;
const EMPTY_PAGE: BlogPage = {
  content: [],
  page: 0,
  size: PAGE_SIZE,
  totalElements: 0,
  totalPages: 0,
};

function formatDate(value?: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function statusLabel(status: string) {
  return status === "READY" ? "Đã duyệt" : "Chưa duyệt";
}

export default function BlogPage() {
  const { callApi } = useApiService();
  const [blogPage, setBlogPage] = useState<BlogPage>(EMPTY_PAGE);
  const [page, setPage] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [keyword, setKeyword] = useState("");
  const [generating, setGenerating] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewPost, setPreviewPost] = useState<BlogPost | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewUpdating, setPreviewUpdating] = useState(false);

  const load = useCallback(async (requestedPage = page) => {
    setLoading(true);
    setLoadError(null);
    try {
      const query = new URLSearchParams({
        page: String(requestedPage),
        size: String(PAGE_SIZE),
      });
      if (search) query.set("search", search);
      const response = await callApi("get", `blog?${query.toString()}`);
      setBlogPage(response?.data ?? EMPTY_PAGE);
      setSelectedIds([]);
    } catch {
      setBlogPage(EMPTY_PAGE);
      setLoadError("Không thể tải dữ liệu bài viết. Vui lòng thử lại.");
      addToast({ title: "Không thể tải danh sách bài viết", color: "danger" });
    } finally {
      setLoading(false);
    }
  }, [callApi, page, search]);

  useEffect(() => {
    void load();
  }, [load]);

  const currentIds = useMemo(() => blogPage.content.map((post) => post.id), [blogPage.content]);
  const allCurrentSelected = currentIds.length > 0 && currentIds.every((id) => selectedIds.includes(id));

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setPage(0);
    setSearch(searchInput.trim());
  };

  const toggleSelected = (id: string, checked: boolean | "indeterminate") => {
    setSelectedIds((current) =>
      checked === true ? [...new Set([...current, id])] : current.filter((item) => item !== id),
    );
  };

  const toggleCurrentPage = (checked: boolean | "indeterminate") => {
    setSelectedIds(checked === true ? currentIds : []);
  };

  const openSavedPost = async (id: string) => {
    setPreviewOpen(true);
    setPreviewLoading(true);
    try {
      const response = await callApi("get", `blog/${id}`);
      setPreviewPost(response?.data ?? null);
    } catch {
      setPreviewOpen(false);
      addToast({ title: "Không thể tải nội dung bài viết", color: "danger" });
    } finally {
      setPreviewLoading(false);
    }
  };

  const updatePostStatus = async (status: "READY" | "NEEDS_REVIEW") => {
    if (!previewPost?.id) return;
    setPreviewUpdating(true);
    try {
      const response = await callApi("patch", `blog/${previewPost.id}/status`, { status });
      const updated = response?.data ?? { ...previewPost, status };
      setPreviewPost(updated);
      setBlogPage((current) => ({
        ...current,
        content: current.content.map((post) => post.id === updated.id ? { ...post, status: updated.status } : post),
      }));
      addToast({ title: status === "READY" ? "Đã duyệt bài viết" : "Đã chuyển về chưa duyệt", color: "success" });
    } catch {
      addToast({ title: "Không thể cập nhật trạng thái bài viết", color: "danger" });
    } finally {
      setPreviewUpdating(false);
    }
  };

  const regeneratePost = () => {
    if (!previewPost) return;
    setKeyword(previewPost.keyword || previewPost.primaryKeyword || "");
    setPreviewOpen(false);
    setCreateOpen(true);
  };

  const deleteSelected = async () => {
    if (!selectedIds.length || !confirm(`Xóa ${selectedIds.length} bài viết đã chọn?`)) return;
    setDeleting(true);
    try {
      await api.delete("blog/bulk", { data: selectedIds });
      addToast({ title: "Đã xóa bài viết được chọn", color: "success" });
      if (page > 0 && blogPage.content.length === selectedIds.length) setPage(page - 1);
      else await load();
    } catch {
      addToast({ title: "Không thể xóa bài viết", color: "danger" });
    } finally {
      setDeleting(false);
    }
  };

  const generatePost = async (event: FormEvent) => {
    event.preventDefault();
    const cleanKeyword = keyword.trim();
    if (!cleanKeyword) {
      addToast({ title: "Hãy nhập keyword cần tạo bài", color: "warning" });
      return;
    }

    setGenerating(true);
    try {
      const baseUrl = (process.env.NEXT_PUBLIC_SEO_AI_BASE_URL || "http://127.0.0.1:8001").replace(/\/$/, "");
      const response = await fetch(`${baseUrl}/admin/blog/full-generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ keyword: cleanKeyword }),
      });
      const result = await response.json();
      if (!response.ok || !result?.status) {
        throw new Error(result?.error || "SEO AI không tạo được bài viết");
      }

      const seoBrief = result.seoBrief ?? {};
      const article = result.article ?? {};
      const generatedPost: BlogPost = {
        id: result.persistence?.saved ? result.persistence.id : "",
        keyword: cleanKeyword,
        title: seoBrief.title || cleanKeyword,
        slug: seoBrief.slug || "",
        metaTitle: seoBrief.metaTitle,
        metaDescription: seoBrief.metaDescription,
        excerpt: seoBrief.excerpt,
        contentMarkdown: article.contentMarkdown || "",
        primaryKeyword: seoBrief.primaryKeyword || cleanKeyword,
        targetAudience: seoBrief.targetAudience,
        searchIntent: seoBrief.searchIntent,
        // A newly generated article must always wait for an admin decision,
        // even when the SEO quality checks pass.
        status: "NEEDS_REVIEW",
        seoScore: result.quality?.score,
        wordCount: article.wordCount,
      };
      setCreateOpen(false);
      setKeyword("");
      setPage(0);
      await load(0);
      setPreviewPost(generatedPost);
      setPreviewOpen(true);
      addToast({
        title: result.status === "READY" ? "Đã tạo bài viết — hãy xem preview" : "Đã tạo bài chưa duyệt — hãy xem preview",
        description: result.persistence?.saved === false ? "Bài đã sinh nhưng chưa lưu được vào database." : undefined,
        color: result.persistence?.saved !== false ? "success" : "warning",
      });
    } catch (error) {
      addToast({
        title: "Không thể tạo bài viết",
        description: error instanceof Error ? error.message : "Kiểm tra SEO AI API và database.",
        color: "danger",
      });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <SidebarInset className="relative w-full">
      <header className="sticky top-0 z-10 flex shrink-0 items-center gap-2 border-b bg-background p-4">
        <SidebarTrigger className="-ml-1" />
        <Separator orientation="vertical" className="mr-2 h-4" />
        <div className="text-sm font-medium">Quản lý Blog</div>
      </header>

      <main className="space-y-4 p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold">Bài viết SEO</h1>
            <p className="text-sm text-muted-foreground">{blogPage.totalElements} bài viết trong database Alpha Wash</p>
          </div>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Tạo bài viết
          </Button>
        </div>

        <Card>
          <CardContent className="space-y-4 pt-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <form onSubmit={submitSearch} className="flex w-full max-w-xl gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={searchInput}
                    onChange={(event) => setSearchInput(event.target.value)}
                    placeholder="Tìm theo keyword, tiêu đề, slug..."
                    className="pl-9"
                  />
                </div>
                <Button type="submit" variant="outline">Tìm kiếm</Button>
              </form>
              {selectedIds.length > 0 && (
                <Button variant="destructive" onClick={deleteSelected} disabled={deleting}>
                  {deleting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Trash2 className="mr-2 h-4 w-4" />}
                  Xóa đã chọn ({selectedIds.length})
                </Button>
              )}
            </div>

            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead className="w-10">
                      <Checkbox checked={allCurrentSelected} onCheckedChange={toggleCurrentPage} aria-label="Chọn trang hiện tại" />
                    </TableHead>
                    <TableHead>Tiêu đề</TableHead>
                    <TableHead>Keyword</TableHead>
                    <TableHead>Trạng thái</TableHead>
                    <TableHead className="text-right">Từ</TableHead>
                    <TableHead>Ngày tạo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow><TableCell colSpan={6} className="py-12 text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" /></TableCell></TableRow>
                  ) : blogPage.content.length === 0 ? (
                    <TableRow><TableCell colSpan={6} className="py-12 text-center text-muted-foreground">
                      {loadError ? (
                        <div className="space-y-2">
                          <div>{loadError}</div>
                          <Button variant="outline" size="sm" onClick={() => void load()}>Thử lại</Button>
                        </div>
                      ) : "Chưa có bài viết."}
                    </TableCell></TableRow>
                  ) : (
                    blogPage.content.map((post: BlogPost) => (
                      <TableRow key={post.id} className="cursor-pointer" onClick={() => void openSavedPost(post.id)}>
                        <TableCell>
                          <Checkbox checked={selectedIds.includes(post.id)} onClick={(event) => event.stopPropagation()} onCheckedChange={(checked) => toggleSelected(post.id, checked)} aria-label={`Chọn ${post.title}`} />
                        </TableCell>
                        <TableCell className="max-w-[360px]">
                          <div className="flex items-center gap-2 truncate font-medium" title={post.title}><Eye className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />{post.title}</div>
                          <div className="truncate text-xs text-muted-foreground">/{post.slug}</div>
                        </TableCell>
                        <TableCell className="max-w-[180px] truncate">{post.primaryKeyword || post.keyword}</TableCell>
                        <TableCell>
                          <Badge variant={post.status === "READY" ? "default" : "outline"}>
                            {post.status === "READY" ? <Check className="mr-1 h-3 w-3" /> : <Bot className="mr-1 h-3 w-3" />}
                            {statusLabel(post.status)}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-right">{post.wordCount?.toLocaleString("vi-VN") ?? "—"}</TableCell>
                        <TableCell>{formatDate(post.generatedAt || post.createdAt)}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </div>

            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span>Trang {blogPage.totalPages ? page + 1 : 0} / {blogPage.totalPages}</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page === 0 || loading} onClick={() => setPage((current) => current - 1)}>
                  <ChevronLeft className="mr-1 h-4 w-4" /> Trước
                </Button>
                <Button variant="outline" size="sm" disabled={page + 1 >= blogPage.totalPages || loading} onClick={() => setPage((current) => current + 1)}>
                  Sau <ChevronRight className="ml-1 h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </main>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent
          className="max-h-[92vh] w-[min(96vw,1200px)] gap-0 overflow-hidden p-0"
          style={{ maxWidth: "min(96vw, 1200px)" }}
        >
          <DialogHeader className="border-b px-6 py-5">
            <div className="flex items-start gap-3 pr-8">
              <FileText className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div className="min-w-0">
                <DialogTitle className="truncate">Preview bài viết</DialogTitle>
                <DialogDescription className="mt-1 truncate">
                  {previewPost?.title || "Đang tải nội dung..."}
                </DialogDescription>
              </div>
              {previewPost && (
                <Badge className="ml-auto shrink-0" variant={previewPost.status === "READY" ? "default" : "outline"}>
                  {statusLabel(previewPost.status)}
                </Badge>
              )}
            </div>
          </DialogHeader>

          {previewLoading ? (
            <div className="flex min-h-[420px] items-center justify-center"><Loader2 className="h-7 w-7 animate-spin text-muted-foreground" /></div>
          ) : previewPost ? (
            <div className="grid min-h-0 overflow-y-auto lg:grid-cols-[280px_minmax(0,1fr)]">
              <aside className="space-y-4 border-b bg-muted/20 p-6 lg:border-b-0 lg:border-r">
                <div>
                  <div className="text-xs font-medium uppercase text-muted-foreground">Keyword</div>
                  <div className="mt-1 text-sm font-medium">{previewPost.keyword || "—"}</div>
                </div>
                <div>
                  <div className="text-xs font-medium uppercase text-muted-foreground">Slug</div>
                  <div className="mt-1 break-all text-sm">/{previewPost.slug || "—"}</div>
                </div>
                <div>
                  <div className="text-xs font-medium uppercase text-muted-foreground">SEO score / số từ</div>
                  <div className="mt-1 text-sm">{previewPost.seoScore ?? "—"} / {previewPost.wordCount?.toLocaleString("vi-VN") ?? "—"}</div>
                </div>
                <div>
                  <div className="text-xs font-medium uppercase text-muted-foreground">Meta title</div>
                  <div className="mt-1 text-sm leading-5">{previewPost.metaTitle || "—"}</div>
                </div>
                <div>
                  <div className="text-xs font-medium uppercase text-muted-foreground">Meta description</div>
                  <div className="mt-1 text-sm leading-5">{previewPost.metaDescription || "—"}</div>
                </div>
              </aside>
              <article className="min-w-0 p-6">
                <div className="mb-3 text-xs font-medium uppercase text-muted-foreground">Nội dung markdown</div>
                <pre className="max-h-[55vh] overflow-auto whitespace-pre-wrap rounded-lg bg-muted/40 p-5 text-sm leading-6">{previewPost.contentMarkdown || "Chưa có nội dung bài viết để preview."}</pre>
              </article>
            </div>
          ) : null}

          <DialogFooter className="border-t px-6 py-4 sm:justify-between">
            <Button type="button" variant="outline" onClick={regeneratePost} disabled={!previewPost || generating || previewUpdating}>
              <RotateCcw className="mr-2 h-4 w-4" /> Gen lại
            </Button>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => void updatePostStatus("NEEDS_REVIEW")} disabled={!previewPost?.id || previewPost.status === "NEEDS_REVIEW" || previewUpdating}>
                Giữ chưa duyệt
              </Button>
              <Button type="button" onClick={() => void updatePostStatus("READY")} disabled={!previewPost?.id || previewPost.status === "READY" || previewUpdating}>
                {previewUpdating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
                Duyệt bài
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={createOpen} onOpenChange={(open) => !generating && setCreateOpen(open)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tạo bài viết bằng AI</DialogTitle>
            <DialogDescription>Nhập keyword. SEO AI sẽ tạo brief, bài markdown và lưu vào database Alpha Wash.</DialogDescription>
          </DialogHeader>
          <form onSubmit={generatePost} className="space-y-4">
            <Input autoFocus value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder="Ví dụ: phủ ceramic cho xe ô tô" disabled={generating} />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)} disabled={generating}>Hủy</Button>
              <Button type="submit" disabled={generating || !keyword.trim()}>
                {generating ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Bot className="mr-2 h-4 w-4" />}
                {generating ? "Đang tạo..." : "Tạo bài viết"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </SidebarInset>
  );
}
