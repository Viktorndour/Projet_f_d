const mongoose = require('mongoose');
const User = require('./models/User');
require('dotenv').config(); // charge le fichier .env

async function createAdmin() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    const adminExists = await User.findOne({ role: 'Admin' });
    if (adminExists) {
      console.log('⚠️ Un admin existe déjà');
      return;
    }

    const admin = new User({
      name: 'Celestine', // ⚠️ utilise "name" comme défini dans ton schéma
      email: 'celestine@gmail.com',
      password: '$2b$10$3wcBcNJB1XDdJj4IqR3AyuiE9XiPdRfi4CaeYBy6pFY1ltZSbXF1W', // hash de "1234567890"
      role: 'Admin', // ⚠️ respecte l’enum (majuscule)
    });

    await admin.save();
    console.log('✅ Admin Celestine créé avec succès dans MongoDB Atlas');
  } catch (err) {
    console.error('Erreur lors de la création de l’admin:', err);
  } finally {
    await mongoose.disconnect();
  }
}

createAdmin();
