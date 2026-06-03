import http from "http";
const req = http.request(
  {
    hostname: "localhost",
    port: 3000,
    path: "/api/upload",
    method: "POST",
    headers: { "Content-Type": "multipart/form-data; boundary=----WebKitFormBoundary7MA4YWxkTrZu0gW" },
  },
  (res) => {
    let data = "";
    res.on("data", (chunk) => data += chunk);
    res.on("end", () => console.log(res.statusCode, data));
  }
);
// Write dummy boundary data
req.write("------WebKitFormBoundary7MA4YWxkTrZu0gW\r\nContent-Disposition: form-data; name=\"image\"; filename=\"test.txt\"\r\nContent-Type: text/plain\r\n\r\nhello\r\n------WebKitFormBoundary7MA4YWxkTrZu0gW--\r\n");
req.end();
