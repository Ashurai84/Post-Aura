import axios from "axios";
import dotenv from "dotenv";
dotenv.config();

async function test() {
  try {
    await axios.post(
      "https://www.linkedin.com/oauth/v2/accessToken",
      new URLSearchParams({
        grant_type: "authorization_code",
        code: "invalid_code_123",
        client_id: process.env.LINKEDIN_CLIENT_ID || "",
        client_secret: process.env.LINKEDIN_CLIENT_SECRET || "",
        redirect_uri: process.env.LINKEDIN_REDIRECT_URI || "",
      }).toString(),
      {
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
      }
    );
  } catch (error: any) {
    console.log("Error response data:", error.response?.data);
  }
}
test();
