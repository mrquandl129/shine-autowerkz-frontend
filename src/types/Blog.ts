export interface BlogPost {
  id: string;
  keyword: string;
  title: string;
  slug: string;
  metaTitle?: string | null;
  metaDescription?: string | null;
  excerpt?: string | null;
  contentMarkdown?: string | null;
  primaryKeyword?: string | null;
  targetAudience?: string | null;
  searchIntent?: string | null;
  secondaryKeywordsJson?: string | null;
  suggestedImagesJson?: string | null;
  outlineJson?: string | null;
  faqJson?: string | null;
  seoBriefJson?: string | null;
  articleJson?: string | null;
  qualityJson?: string | null;
  status: "READY" | "NEEDS_REVIEW" | string;
  seoScore?: number | null;
  wordCount?: number | null;
  createdBy?: string | null;
  generatedAt?: string | null;
  createdAt?: string | null;
}

export interface BlogPage {
  content: BlogPost[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}
