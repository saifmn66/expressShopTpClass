const { PostgreSqlContainer } = require("@testcontainers/postgresql");
const { Pool } = require("pg");
const { createApp } = require("../../src/app");
const { request } = require("express");
const {initDb} = require("../../src/db/init");

describe('API', () => {
  let container;
  let pool;
  let app;
  let mailer;

  beforeAll(async () => {
    container = await new PostgreSqlContainer("postgres:16-alpine").start();
    pool = new Pool({
      connectionString: container.getConnectionUri(),
    });
    mailer = {
      send: jest.fn().mockResolvedValue(),
    };
    app = createApp({ pool, mailer });
  });

  afterAll(async () => {
    await pool.end();
    await container.stop();''
  });

  beforeEach(async () => {
    await initDb(pool);
    mailer.send.mockClear();
  });

  describe("products", () => {
    test("Get /products renvoie la liste des produits demandes", async () => {
      const response = await request(app).get("/products");
      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(3);
      expect(response.body[0].name).toBe("Souris sans fil");
    });
  });

  test("GET /products/:id renvoie 404 si le produit n'existe pas", async () => {
    const response = await request(app).get("/products/5");
    expect(response.status).toBe(404);
    expect(response.body.error).toBe("Produit non trouvé");
  });

  test("POST /orders creer une commande et fait deminuer le stock des produits", async () => {
    const response = await request(app)
      .post("/orders")
      .send({
        customerEmail: "john.doe@example.com",
        items: [{ productId: 1, quantity: 2 }],
      });
    expect(response.status).toBe(201);
    expect(response.body.total).toBe(49.8);
    expect(response.body.status).toBe("confirmed");

    const product = await request(app).get('/products/1');
    expect(product.body.stock).toBe(8);

  });
});
