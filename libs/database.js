import { database } from "./firebase";

class DatabaseServices {
  constructor() {
    this.database = database;
  }
  async createUser(userName, userId, userEmail, userPass) {
    const data = {
      name: userName,
      id: userId,
      email: userEmail,
      pass: userPass,
    };
    await set(ref(this.database, "user/1234"), data);
  }
}

export const db = new DatabaseServices();
