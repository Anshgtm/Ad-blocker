from __future__ import annotations

from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field

GenerationMode = Literal["text-to-3d", "image-to-3d"]
GenerationStrategy = Literal["native", "txt2img-to-3d"]
GenerationQuality = Literal["draft", "standard", "high"]
ModelFormat = Literal["glb", "gltf", "obj"]
JobStatus = Literal[
    "queued",
    "started",
    "preprocessing",
    "generating",
    "postprocessing",
    "completed",
    "failed",
    "cancelled",
]


class ProviderCapabilities(BaseModel):
    id: str
    name: str
    description: str
    modes: List[GenerationMode]
    strategy: GenerationStrategy
    available: bool
    unavailableReason: Optional[str] = None
    minVramGb: int
    license: str
    licenseNotice: Optional[str] = None
    supportsMultiView: bool = False
    supportedFormats: List[ModelFormat] = Field(default_factory=lambda: ["glb"])
    isMock: bool = False


class GenerateImageRequest(BaseModel):
    job_id: str = Field(min_length=1, max_length=128)
    provider: str
    quality: GenerationQuality = "standard"
    output_format: ModelFormat = "glb"
    image_key: str = Field(min_length=1)
    prompt: Optional[str] = None
    remove_background: bool = True


class GenerateTextRequest(BaseModel):
    job_id: str = Field(min_length=1, max_length=128)
    provider: str
    quality: GenerationQuality = "standard"
    output_format: ModelFormat = "glb"
    prompt: str = Field(min_length=4, max_length=1000)


class BoundingBoxSchema(BaseModel):
    min: List[float]
    max: List[float]
    dimensions: List[float]


class TextureInfoSchema(BaseModel):
    hasTextures: bool = False
    hasPBR: bool = False
    maps: List[str] = Field(default_factory=list)
    resolution: Optional[str] = None


class JobResultSchema(BaseModel):
    file_key: str
    original_file_key: Optional[str] = None
    exports: Dict[str, str]
    supported_formats: List[ModelFormat]
    thumbnail_key: Optional[str] = None
    file_size: int
    polygon_count: Optional[int] = None
    vertex_count: Optional[int] = None
    bounding_box: Optional[BoundingBoxSchema] = None
    is_watertight: Optional[bool] = None
    texture_information: TextureInfoSchema = Field(default_factory=TextureInfoSchema)
    processing_time_ms: Optional[int] = None


class JobErrorSchema(BaseModel):
    code: str
    message: str


class JobAcceptedResponse(BaseModel):
    success: bool = True
    job_id: str
    status: JobStatus


class JobStatusResponse(BaseModel):
    job_id: str
    status: JobStatus
    stage: str
    progress: Optional[int] = None
    is_mock: bool = False
    intermediate_image_key: Optional[str] = None
    result: Optional[JobResultSchema] = None
    error: Optional[JobErrorSchema] = None
