import http from "node:http";
http.createServer((req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.end(JSON.stringify({ hello: "Node" }));
}).listen(3000, () => console.log("Server is running at http://localhost:3000"));
