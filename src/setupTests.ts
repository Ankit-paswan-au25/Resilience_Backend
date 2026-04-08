/// <reference types="jest" />

jest.mock('./utils/prisma', () => ({
  prisma: {
    event: {
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      findUnique: jest.fn(),
    },
  },
}));
