import axios from "axios";
import type {
  DashboardStatsDto,
  GenerationDto,
  ModelDto,
  ModelFormat,
  ProjectDto,
  ProviderDescriptor,
  UserDto,
} from "@platform/shared-types";
import type {
  CreateGenerationInput,
  CreateProjectInput,
  ForgotPasswordInput,
  LoginInput,
  PresignUploadInput,
  RegisterInput,
  ResetPasswordInput,
} from "@platform/shared-validation";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export const SOCKET_BASE_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL || API_BASE_URL;

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  timeout: 4000,
  headers: {
    "Content-Type": "application/json",
  },
});

export function extractApiErrorMessage(error: unknown, fallback = "Request failed"): string {
  if (axios.isAxiosError(error)) {
    const serverMessage = error.response?.data?.error?.message;
    if (typeof serverMessage === "string" && serverMessage.length > 0) {
      return serverMessage;
    }
    if (error.message) {
      return error.message;
    }
  }
  if (error instanceof Error) {
    return error.message;
  }
  return fallback;
}

export const authApi = {
  async register(input: RegisterInput): Promise<{ user: UserDto }> {
    const { data } = await api.post("/api/auth/register", input);
    return data;
  },
  async login(input: LoginInput): Promise<{ user: UserDto }> {
    const { data } = await api.post("/api/auth/login", input);
    return data;
  },
  async logout(): Promise<void> {
    await api.post("/api/auth/logout");
  },
  async me(): Promise<{ user: UserDto }> {
    const { data } = await api.get("/api/auth/me");
    return data;
  },
  async forgotPassword(input: ForgotPasswordInput): Promise<{ message: string; devResetToken?: string }> {
    const { data } = await api.post("/api/auth/forgot-password", input);
    return data;
  },
  async resetPassword(input: ResetPasswordInput): Promise<{ message: string }> {
    const { data } = await api.post("/api/auth/reset-password", input);
    return data;
  },
};

export const providersApi = {
  async list(): Promise<{ providers: ProviderDescriptor[]; aiEngineReachable: boolean }> {
    const { data } = await api.get("/api/providers");
    return data;
  },
};

export const projectsApi = {
  async list(): Promise<{ projects: ProjectDto[] }> {
    const { data } = await api.get("/api/projects");
    return data;
  },
  async create(input: CreateProjectInput): Promise<{ project: ProjectDto }> {
    const { data } = await api.post("/api/projects", input);
    return data;
  },
  async getById(id: string): Promise<{ project: ProjectDto; generations: GenerationDto[] }> {
    const { data } = await api.get(`/api/projects/${id}`);
    return data;
  },
  async remove(id: string): Promise<void> {
    await api.delete(`/api/projects/${id}`);
  },
};

export const uploadsApi = {
  async presign(input: PresignUploadInput): Promise<{
    uploadUrl: string;
    objectKey: string;
    publicPreviewUrl: string;
    uploadMode: "presigned-put" | "multipart-proxy";
  }> {
    const { data } = await api.post("/api/uploads/presign", input);
    return data;
  },
  async uploadFile(file: File, width: number, height: number): Promise<{
    objectKey: string;
    previewUrl: string;
  }> {
    const presigned = await this.presign({
      fileName: file.name,
      contentType: file.type as PresignUploadInput["contentType"],
      fileSize: file.size,
      width,
      height,
    });

    if (presigned.uploadMode === "multipart-proxy") {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("objectKey", presigned.objectKey);
      const { data } = await api.post("/api/uploads/direct", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return {
        objectKey: data.objectKey,
        previewUrl: data.publicPreviewUrl,
      };
    }

    await axios.put(presigned.uploadUrl, file, {
      headers: { "Content-Type": file.type },
    });

    return {
      objectKey: presigned.objectKey,
      previewUrl: presigned.publicPreviewUrl,
    };
  },
};

export const generationsApi = {
  async create(input: CreateGenerationInput): Promise<{
    success: true;
    generationId: string;
    status: "queued";
  }> {
    const { data } = await api.post("/api/generations", input);
    return data;
  },
  async list(params?: Record<string, string | number | undefined>): Promise<{
    generations: GenerationDto[];
    total: number;
    page: number;
    limit: number;
    stats: DashboardStatsDto;
  }> {
    const { data } = await api.get("/api/generations", { params });
    return data;
  },
  async getById(id: string): Promise<{ generation: GenerationDto }> {
    const { data } = await api.get(`/api/generations/${id}`);
    return data;
  },
  async cancel(id: string): Promise<{ generation: GenerationDto }> {
    const { data } = await api.post(`/api/generations/${id}/cancel`);
    return data;
  },
  async retry(id: string): Promise<{ success: true; generationId: string; status: "queued" }> {
    const { data } = await api.post(`/api/generations/${id}/retry`);
    return data;
  },
};

export const modelsApi = {
  async getById(id: string): Promise<{ model: ModelDto; viewUrl: string }> {
    const { data } = await api.get(`/api/models/${id}`);
    return data;
  },
  async getDownloadUrl(id: string, format: ModelFormat): Promise<{ downloadUrl: string; fileName: string }> {
    const { data } = await api.get(`/api/models/${id}/download`, {
      params: { format },
    });
    return data;
  },
  async remove(id: string): Promise<void> {
    await api.delete(`/api/models/${id}`);
  },
};
