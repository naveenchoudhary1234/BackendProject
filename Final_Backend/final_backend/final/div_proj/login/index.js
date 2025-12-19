const express = require('express');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const session = require('express-session');
const mongoose = require('mongoose');
const adminCredentials = require('./adminCredentials.json');
require('dotenv').config();

// MongoDB Connection
mongoose.connect('mongodb://localhost:27017/cartier_db', {
  useNewUrlParser: true,
  useUnifiedTopology: true
}).then(() => {
  console.log('Connected to MongoDB');
}).catch(err => {
  console.error('MongoDB connection error:', err);
});

// User Schema
const userSchema = new mongoose.Schema({
  name: String,
  email: { type: String, unique: true },
  password: String,
  createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);

const app = express();
app.use(session({
  secret: 'your_secret_key', // Use a unique, secure string for production
  resave: false,
  saveUninitialized: true,
}));

const signupFilePath = path.join(__dirname, 'SignupUsers.txt');
const loginFilePath = path.join(__dirname, 'LoginUsers.txt');
const CartierPath = path.join(__dirname, '../Cartier');
const productsFilePath = path.join(__dirname, 'products.json');



app.use(express.urlencoded({ extended: true }));
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Serve static files from the Cartier directory
app.use(express.static(CartierPath));

// Additional static directories if needed
app.use('/public', express.static('public'));

app.get('/', (req, res) => {
  res.render('Login');
});
app.get('/products', (req, res) => {
  fs.readFile(productsFilePath, 'utf8', (err, data) => {
    if (err) {
      console.error('Error reading products file:', err);
      return res.status(500).send('Error fetching products.');
    }
    res.json(JSON.parse(data));
  });
});

app.get('/signup', (req, res) => {
  res.render('Signup');
});

app.post('/submitSignup', async (req, res) => {
  const { name, email, password } = req.body;
  
  try {
    // Check if the email is already registered
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).send('Email already registered.');
    }

    // Hash the password
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    // Create new user
    const user = new User({
      name,
      email,
      password: hashedPassword
    });

    await user.save();
    res.redirect('/cartier')

    

  } catch (err) {
    console.error('Error processing signup:', err);
    res.status(500).send('Error processing your signup.');
  }
});

app.post('/submitLogin', async (req, res) => {
  const { name, email, password } = req.body;

  try {
    // Find user by email
    const user = await User.findOne({ email });
    
    if (!user) {
      return res.status(401).send('Invalid credentials or user not signed up. Please sign up first.');
    }

    // Compare passwords
    const isMatch = await bcrypt.compare(password, user.password);
    
    if (isMatch) {
      // Save the login attempt (without storing the password)
      const formData = `Name: ${name}\nEmail: ${email}\nLogin Time: ${new Date().toISOString()}\n\n`;
      await fs.promises.appendFile(loginFilePath, formData);
      res.redirect('/cartier')
    } else {
      res.status(401).send('Invalid credentials or user not signed up. Please sign up first.');
    }

  } catch (err) {
    console.error('Error processing login:', err);
    res.status(500).send('Error processing your login.');
  }
});

app.get('/cartier', (req, res) => {
    res.sendFile(path.join(CartierPath, 'cartier.html'));
});

const readContactData = () => {
  try {
    const data = fs.readFileSync('contact.txt', 'utf8');
    return data.split('---\n\n').filter((item) => item.trim() !== ''); // Split by separator and filter empty entries
  } catch (err) {
    console.error('Error reading file:', err);
    return [];
  }
};

// Route to display the contact form
app.get('/contact', (req, res) => {
  res.render('contact');
});

// Route to handle form submission (Create)
app.post('/submit-contact', (req, res) => {
  const { name, email, message } = req.body;

  const contactData = `Name: ${name}\nEmail: ${email}\nMessage: ${message}\n\n---\n\n`;

  fs.appendFile('contact.txt', contactData, (err) => {
    if (err) {
      console.error('Error writing to file:', err);
      res.status(500).send('Error processing your request.');
    } else {
      console.log(`New submission: Name: ${name}, Email: ${email}, Message: ${message}`);
      res.send('Thank you for contacting us!');
    }
  });
});

// Route to read and display all contact submissions (Read)
app.get('/contacts', (req, res) => {
  const contactData = readContactData();
  res.render('contacts', { contacts: contactData });
});

// Route to update a contact (Update)
app.get('/edit-contact/:index', (req, res) => {
  const index = parseInt(req.params.index);
  const contactData = readContactData();

  if (index >= 0 && index < contactData.length) {
    const contact = contactData[index];
    res.render('edit-contact', { contact, index });
  } else {
    res.status(404).send('Contact not found');
  }
});

app.post('/update-contact/:index', (req, res) => {
  const index = parseInt(req.params.index);
  const { name, email, message } = req.body;

  let contactData = readContactData();

  if (index >= 0 && index < contactData.length) {
    // Update the specific contact entry
    contactData[index] = `Name: ${name}\nEmail: ${email}\nMessage: ${message}\n\n---\n\n`;

    // Write the updated data back to the file
    fs.writeFile('contact.txt', contactData.join(''), (err) => {
      if (err) {
        console.error('Error writing to file:', err);
        res.status(500).send('Error processing your request.');
      } else {
        res.send('Contact updated successfully!');
      }
    });
  } else {
    res.status(404).send('Contact not found');
  }
});

// Route to delete a contact (Delete)
app.post('/delete-contact/:index', (req, res) => {
  const index = parseInt(req.params.index);

  let contactData = readContactData();

  if (index >= 0 && index < contactData.length) {
    // Remove the specific contact entry
    contactData.splice(index, 1);

    // Write the updated data back to the file
    fs.writeFile('contact.txt', contactData.join(''), (err) => {
      if (err) {
        console.error('Error writing to file:', err);
        res.status(500).send('Error processing your request.');
      } else {
        res.send('Contact deleted successfully!');
      }
    });
  } else {
    res.status(404).send('Contact not found');
  }
});

app.get('/review', (req, res) => {
  res.render('review');
});

// Route to handle form submission (Create)
app.post('/submit-review', (req, res) => {
  const { name, rating, comment } = req.body;
  
  // Prepare the review data to be stored in review.txt
  const reviewData = `Name: ${name}\nRating: ${rating}\nComment: ${comment}\n\n---\n\n`;

  // Append the review data to 'review.txt'
  fs.appendFile('review.txt', reviewData, (err) => {
    if (err) {
      console.error('Error writing to file:', err);
      res.status(500).send('Error processing your review.');
    } else {
      console.log(`Review by ${name} saved.`);
      res.send('Thank you for your review!');
    }
  });
});

// Route to display all reviews (Read)
app.get('/reviews', (req, res) => {
  // Read the review data from the file
  fs.readFile('review.txt', 'utf8', (err, data) => {
    if (err) {
      console.error('Error reading file:', err);
      res.status(500).send('Error fetching reviews.');
    } else {
      // Split reviews by the separator '---\n\n'
      const reviews = data.split('---\n\n').filter(item => item.trim() !== '');
      res.render('reviews', { reviews });
    }
  });
});

// Route to edit a specific review (Update)
app.get('/edit-review/:index', (req, res) => {
  const { index } = req.params;

  // Read the review data from the file
  fs.readFile('review.txt', 'utf8', (err, data) => {
    if (err) {
      console.error('Error reading file:', err);
      res.status(500).send('Error fetching reviews.');
    } else {
      const reviews = data.split('---\n\n').filter(item => item.trim() !== '');
      const reviewToEdit = reviews[index];

      if (reviewToEdit) {
        // Extract the data to pre-fill the form
        const [name, rating, comment] = reviewToEdit.split('\n').map(line => line.split(': ')[1]);
        res.render('edit-review', { index, name, rating, comment });
      } else {
        res.status(404).send('Review not found.');
      }
    }
  });
});

// Route to handle editing a specific review (Update)
app.post('/update-review/:index', (req, res) => {
  const { index } = req.params;
  const { name, rating, comment } = req.body;

  // Read the review data from the file
  fs.readFile('review.txt', 'utf8', (err, data) => {
    if (err) {
      console.error('Error reading file:', err);
      res.status(500).send('Error fetching reviews.');
    } else {
      let reviews = data.split('---\n\n').filter(item => item.trim() !== '');
      const updatedReview = `Name: ${name}\nRating: ${rating}\nComment: ${comment}\n\n---\n\n`;

      // Update the specific review
      if (reviews[index]) {
        reviews[index] = updatedReview;
        const updatedData = reviews.join('\n');
        
        // Write the updated data back to the file
        fs.writeFile('review.txt', updatedData, (err) => {
          if (err) {
            console.error('Error writing to file:', err);
            res.status(500).send('Error saving updated review.');
          } else {
            res.send('Review updated successfully!');
          }
        });
      } else {
        res.status(404).send('Review not found.');
      }
    }
  });
});

// Route to delete a specific review (Delete)
app.post('/delete-review/:index', (req, res) => {
  const { index } = req.params;

  // Read the review data from the file
  fs.readFile('review.txt', 'utf8', (err, data) => {
    if (err) {
      console.error('Error reading file:', err);
      res.status(500).send('Error fetching reviews.');
    } else {
      let reviews = data.split('---\n\n').filter(item => item.trim() !== '');

      // Remove the specific review
      if (reviews[index]) {
        reviews.splice(index, 1);
        const updatedData = reviews.join('\n');

        // Write the updated data back to the file
        fs.writeFile('review.txt', updatedData, (err) => {
          if (err) {
            console.error('Error writing to file:', err);
            res.status(500).send('Error deleting review.');
          } else {
            res.send('Review deleted successfully!');
          }
        });
      } else {
        res.status(404).send('Review not found.');
      }
    }
  });
});
    // Route to render admin login page
app.get('/admin-login', (req, res) => {
  res.render('admin-login'); // Create an EJS file for admin login
});

// Route to handle admin login
app.post('/admin-login', (req, res) => {
  const { username, email, password } = req.body;

  console.log('Input:', username, email, password);
  console.log('Stored:', adminCredentials.username, adminCredentials.email, adminCredentials.password);

  if (
    username === adminCredentials.username &&
    email === adminCredentials.email &&
    password === adminCredentials.password
  ) {
    req.session.isAdmin = true;
    res.redirect('/admin-dashboard');
  } else {
    res.status(401).send('Invalid admin credentials');
  }
});

// Route to handle admin logout
app.get('/admin-logout', (req, res) => {
  req.session.destroy(); // Destroy admin session
  res.redirect('/admin-login');
});

// Middleware to protect admin routes
const isAdmin = (req, res, next) => {
  if (req.session.isAdmin) {
    next();
  } else {
    res.status(403).send('Access denied. Admins only.');
  }
};

// Admin dashboard route
app.get('/admin-dashboard', isAdmin, (req, res) => {
  res.render('admin-dashboard'); // Create an EJS file for admin dashboard
});

// Route to update product information
app.post('/update-product', isAdmin, (req, res) => {
  const { product, price } = req.body;

  // Read existing products
  fs.readFile(productsFilePath, 'utf8', (err, data) => {
    if (err && err.code !== 'ENOENT') {
      console.error('Error reading products file:', err);
      return res.status(500).send('Error updating product.');
    }

    const products = data ? JSON.parse(data) : {};
    products[product] = price; // Update or add product

    // Write updated products back to file
    fs.writeFile(productsFilePath, JSON.stringify(products, null, 2), (err) => {
      if (err) {
        console.error('Error writing products file:', err);
        return res.status(500).send('Error updating product.');
      }
      res.send('Product updated successfully!');
    });
  });
});


const PORT = 3001;
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
});
