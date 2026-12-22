const test = require("node:test");
const assert = require("node:assert/strict");
const app = require("./index");

async function withServer(fn) {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

test("GET /api/health returns 200 and configuration flags", async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.ok, true);
    assert.equal(typeof body.cloudinaryConfigured, "boolean");
    assert.equal(typeof body.firebaseAdminConfigured, "boolean");
  });
});

test("POST /api/delete-cloudinary-image rejects unauthenticated requests with 401", async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/delete-cloudinary-image`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ publicId: "sample_id" }),
    });
    assert.equal(res.status, 401);
  });
});

test("POST /api/delete-user rejects unauthenticated requests with 401", async () => {
  await withServer(async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/delete-user`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uid: "user-123" }),
    });
    assert.equal(res.status, 401);
  });
});
