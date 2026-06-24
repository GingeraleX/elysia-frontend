import { describe, expect, it, mock } from "bun:test";

/**
 * Eden's parser revives the config list's ISO timestamp before the decoder sees
 * it, so the boundary decoder must preserve that value rather than erase it.
 */
let reply: { data: unknown; error: unknown } = { data: null, error: null };

void mock.module("@/lib/eden", () => ({
  api: {
    user: {
      config: (_params: { user_id: string }) => ({
        list: {
          get: async () => reply,
        },
      }),
    },
  },
}));

const { getConfigList } = await import("./get-config-list");

describe("getConfigList", () => {
  it("keeps a last_update_time that Eden revived into a Date", async () => {
    reply = {
      data: {
        configs: [
          {
            config_id: "config-1",
            name: "Production",
            default: true,
            last_update_time: new Date("2026-11-09T12:17:20.047Z"),
          },
        ],
        warnings: [],
      },
      error: null,
    };

    await expect(getConfigList("u-1")).resolves.toEqual({
      configs: [
        {
          config_id: "config-1",
          name: "Production",
          last_update_time: "2026-11-09T12:17:20.047Z",
          default: true,
        },
      ],
      warnings: [],
    });
  });
});
