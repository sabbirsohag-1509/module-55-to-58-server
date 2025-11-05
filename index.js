const express = require("express");
const app = express();
const cors = require("cors");
require("dotenv").config();
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
const admin = require("firebase-admin");
const port = process.env.PORT || 3000;

const serviceAccount = require("./smart-deals-firebase-adminsdk.json");
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

//middleware
app.use(cors());
app.use(express.json());

const logger = (req, res, next) => {
  console.log("Logging Info");
  next();
};

const verifyFireBaseToken = async (req, res, next) => {
  console.log("In the verify Middleware", req.headers.authorization);

  if (!req.headers.authorization) {
    return res.status(401).send({ message: "Unauthorized Access" });
  }
  const token = req.headers.authorization.split(" ")[1];

  if (!token) {
    return res.status(401).send({ message: "Unauthorized Access." });
  }

  //verify id token
  try {
    const userInfo = await admin.auth().verifyIdToken(token);
    console.log("Decoded User Info:", userInfo);

    next();
  }
  catch {
    return res.status(401).send({ message: "Unauthorized Access." });
  }
};

app.get("/", (req, res) => {
  res.send("Smart Deals Server is Running");
});

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@mycluster.eyaxb6h.mongodb.net/?appName=myCluster`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

async function run() {
  try {
    await client.connect();

    const myDB = client.db("smartDealsDB");
    const productsCollections = myDB.collection("products");
    const bidsCollections = myDB.collection("bids");
    const usersCollections = myDB.collection("users");
    // const myProductCollections = myDB.collection("myProducts")

    //Users API
    app.post("/users", async (req, res) => {
      const newUser = req.body;

      const email = req.body.email;
      const query = { email: email };
      const existingUser = await usersCollections.findOne(query);

      if (existingUser) {
        res.send({
          Message: "User already in Exist do need add to user again",
        });
      } else {
        const result = await usersCollections.insertOne(newUser);
        res.send(result);
      }
    });

    //*****Products Collection API's here*****//
    //1. POST
    app.post("/products", async (req, res) => {
      const newProducts = req.body;
      const result = await productsCollections.insertOne(newProducts);
      res.send(result);
    });

    //

    app.get("/newProduct", async (req, res) => {
      const email = req.query.email;
      const query = {};

      const result = await productsCollections
        .find({ sellerEmail: email })
        .toArray();
      res.send(result);
    });

    // latest যে ৬ টা product সেটার api
    app.get("/latestProducts", async (req, res) => {
      const result = await productsCollections
        .find()
        .sort({ created_at: -1 })
        .limit(6)
        .toArray();
      res.send(result);
    });

    //2. GET
    //[N.B.=> ডাটা sort, skip, limit, ইত্যাদি কাজ গুলো এখান থেকে করতে পারবো ]
    //.sort({ price_min: 1 }).skip(1).limit(1)
    app.get("/products", async (req, res) => {
      // const projectFields = {title: 1, price_min: 1, price_max: 1, image:1 } //এখান থেকে customize করতে পারবো
      //  কোন কোন ডাটা নিবো ;
      // const result = await productsCollections.find().sort({ price_min: 1 }).skip(2).limit(4).project(projectFields).toArray();

      console.log(req.query);
      const email = req.query.email;
      const query = {};
      if (email) {
        query.email = email;
      }

      const result = await productsCollections.find(query).toArray();
      res.send(result);
    });

    //3.PATCH
    app.patch("/products/:id", async (req, res) => {
      const id = req.params.id;
      const updatedProduct = req.body;
      const query = { _id: new ObjectId(id) };
      const update = {
        $set: {
          name: updatedProduct.name,
          price: updatedProduct.price,
        },
      };
      const options = {};
      const result = await productsCollections.updateOne(
        query,
        update,
        options
      );
      res.send(result);
    });

    //4.  DELETE
    app.delete("/products/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await productsCollections.deleteOne(query);
      res.send(result);
    });

    //5. FIND data (অনেকটা get আর delete এর মতই)...
    app.get("/products/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await productsCollections.findOne(query);
      res.send(result);
    });

    //*****Bids Collection API's here*****//

    // GET
    app.get("/bids", logger, verifyFireBaseToken, async (req, res) => {
      // console.log('header', req.headers)
      const email = req.query.email;
      const query = {};

      if (email) {

        if (email !== req.token_email) {
          return res.status(403).send({ message: "Forbidden Access" });
        }

        query.buyerEmail = email;
      }

      const result = await bidsCollections.find(query).toArray();
      res.send(result);
    });

    // Bids korar por-
    app.get("/products/bids/:productId", async (req, res) => {
      const productId = req.params.productId;
      const query = { productId: productId }; //বাম পাশের টা ডাটাবেস এর productId...আর /:productId আমাদের এই id
      const result = await bidsCollections
        .find(query)
        .sort({ offeredPrice: -1 })
        .toArray();
      res.send(result);
    });

    //POST
    app.post("/bids", async (req, res) => {
      const newBids = req.body;
      const result = await bidsCollections.insertOne(newBids);
      res.send(result);
    });

    //DELETE
    app.delete("/bids/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await bidsCollections.deleteOne(query);
      res.send(result);
    });

    //PATCH
    app.patch("/bids/:id", async (req, res) => {
      const id = req.params.id;
      const updatedBid = req.body;
      const query = { _id: new ObjectId(id) };
      const update = {
        $set: {
          name: updatedBid.name,
          email: updatedBid.email,
        },
      };
      const option = {};
      const result = await bidsCollections.updateOne(query, update, option);
      res.send(result);
    });

    //FIND
    app.get("/bids/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await bidsCollections.findOne(query);
      res.send(result);
    });

    await client.db("admin").command({ ping: 1 });
    console.log(
      "Pinged your deployment. You successfully connected to MongoDB!"
    );
  } finally {
  }
}
run().catch(console.dir);

app.listen(port, () => {
  console.log(`Smart Deals Server is running on port: ${port}`);
});
