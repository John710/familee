import { profileKeyApi } from "@/lib/profile";
export async function DELETE(request: Request, { params }: { params: Promise<{ keyId: string }> }) {
    return profileKeyApi.DELETE(request, (await params).keyId);
}
