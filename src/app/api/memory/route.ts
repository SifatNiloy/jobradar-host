import { NextRequest, NextResponse } from "next/server";
import {
  getMemoryStore,
  addMemory,
  updateMemory,
  deleteMemory,
  togglePinMemory,
  syncMemoriesFromProfile,
} from "@/lib/storage";
import { MemoryCategory } from "@/types/memory";
import { sandboxed } from "@/server/sandbox";

// GET /api/memory — list all memories
async function GET_handler() {
  try {
    const store = await getMemoryStore();
    return NextResponse.json(store);
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to load memories" },
      { status: 500 }
    );
  }
}

// POST /api/memory — add a new memory OR sync from profile
async function POST_handler(req: NextRequest) {
  try {
    const body = await req.json();
    const { content, category, source, pinned, action } = body as {
      content?: string;
      category?: MemoryCategory;
      source?: "user" | "ai_inferred";
      pinned?: boolean;
      action?: "sync_profile";
    };

    if (action === "sync_profile") {
      const store = await syncMemoriesFromProfile();
      return NextResponse.json({ success: true, store });
    }

    if (!content || !content.trim()) {
      return NextResponse.json(
        { error: "Memory content is required" },
        { status: 400 }
      );
    }

    const memory = await addMemory(
      content,
      category || "other",
      source || "user",
      pinned || false
    );

    return NextResponse.json({ memory });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to create memory" },
      { status: 500 }
    );
  }
}

// PUT /api/memory — update a memory by id
async function PUT_handler(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, content, category, pinned, action } = body as {
      id: string;
      content?: string;
      category?: MemoryCategory;
      pinned?: boolean;
      action?: "toggle_pin";
    };

    if (!id) {
      return NextResponse.json(
        { error: "Memory ID is required" },
        { status: 400 }
      );
    }

    if (action === "toggle_pin") {
      const memory = await togglePinMemory(id);
      if (!memory) {
        return NextResponse.json(
          { error: "Memory not found" },
          { status: 404 }
        );
      }
      return NextResponse.json({ memory });
    }

    const memory = await updateMemory(id, { content, category, pinned });
    if (!memory) {
      return NextResponse.json(
        { error: "Memory not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ memory });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to update memory" },
      { status: 500 }
    );
  }
}

// DELETE /api/memory — delete a memory by id (passed as query param)
async function DELETE_handler(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json(
        { error: "Memory ID is required" },
        { status: 400 }
      );
    }

    const deleted = await deleteMemory(id);
    if (!deleted) {
      return NextResponse.json(
        { error: "Memory not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to delete memory" },
      { status: 500 }
    );
  }
}

export const GET = sandboxed(GET_handler);
export const POST = sandboxed(POST_handler);
export const PUT = sandboxed(PUT_handler);
export const DELETE = sandboxed(DELETE_handler);
