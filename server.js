import express from 'express';
import { graphqlHTTP } from 'express-graphql';
import { buildSchema, GraphQLError } from 'graphql';

// Use DataLoader to batch and cache database queries
import DataLoader from 'dataloader';

// Sample data
const books = [
    {
        id: '1',
        title: 'The Great Gatsby',
        author: 'F. Scott Fitzgerald',
        year: 1925,
        genre: 'Novel'
    },
    {
        id: '2',
        title: 'To Kill a Mockingbird',
        author: 'Harper Lee',
        year: 1960,
        genre: 'Southern Gothic'
    }
];

// Define the schema using GraphQL schema language
const schema = buildSchema(`
  # A book has a title, author, and publication year
  type Book {
    id: ID!
    title: String!
    author: String!
    year: Int
    genre: String
  }

  # The "Query" type is the root of all GraphQL queries
  type Query {
    # Get all books
    books: [Book!]!
    # Get a specific book by ID
    book(id: ID!): Book
    # Search books by title or author
    searchBooks(query: String!): [Book!]!
  }

  # Input type for adding/updating books
  input BookInput {
    title: String
    author: String
    year: Int
    genre: String
  }

  type Mutation {
    # Add a new book
    addBook(input: BookInput!): Book!
    # Update an existing book
    updateBook(id: ID!, input: BookInput!): Book
    # Delete a book
    deleteBook(id: ID!): Boolean
  }
`);

// Create a loader for books
const bookLoader = new DataLoader(async (ids) => {
    // This would be a database query in a real app
    const results = ids.map(id => {
        const book = books.find(book => book.id === id);
        if (!book) {
            throw new Error('Book not found');
        }
        return book;
    });
    return results;
});

// Implement Resolvers
// Define resolvers for the schema fields
const root = {
    // Resolver for fetching all books
    books: () => books,

    // Resolver for fetching a single book by ID
    book: ({ id }) => {
        return bookLoader.load(id);
    },

    // Resolver for searhing books
    searchBooks: ({ query }) => {
        const searchTerm = query.toLowerCase();
        return books.filter(
            book =>
                book.title.toLowerCase().includes(searchTerm) ||
                book.author.toLowerCase().includes(searchTerm)
        );
    },

    // Mutation resolvers
    addBook: ({ input }) => {
        // Data Validation
        // Validate input data before processing:
        if (input.year && (input.year < 0 || input.year > new Date().getFullYear() + 1)) {
            throw new GraphQLError('Ivalid publication year', {
                extensions: { code: 'BAD_USER_INPUT '}
            });
        }

        const newBook = {
            id: String(books.length + 1),
            ...input
        }
        books.push(newBook);
        return newBook;
    },

    updateBook: ({ id, input }) => {
        const bookIndex = books.findIndex(book => book.id === id);
        if (bookIndex === -1) return null;

        const updatedBook = {
            ...books[bookIndex],
            ...input
        }
        books[bookIndex] = updatedBook;
        return updatedBook;
    },

    deleteBook: ({ id }) => {
        const bookIndex = books.findIndex((book) => book.id === id);
        if (bookIndex === -1) return false;

        books.splice(bookIndex, 1);
        return true;
    }
}

// Set up Express Server
const app = express();

// Set up the GraphQL endpoint
app.use('/graphql', graphqlHTTP({
    schema: schema,
    rootValue: root,
    // Enable the GraphiQL interface for testing
    graphiql: true
}));

// Start the server
const PORT = 4000;
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}/graphql`);
});