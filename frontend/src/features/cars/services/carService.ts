import { CarListing } from "@/types";
import { MOCK_CARS } from "@/mocks/cars";

export async function getCars(): Promise<CarListing[]> {
  // Simulate network latency for realistic feel
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(MOCK_CARS);
    }, 100);
  });
}

export async function getFeaturedCars(): Promise<CarListing[]> {
  return new Promise((resolve) => {
    setTimeout(() => {
      resolve(MOCK_CARS.filter((c) => c.isFeatured));
    }, 100);
  });
}

export async function getCarById(id: string): Promise<CarListing | null> {
  return new Promise((resolve) => {
    setTimeout(() => {
      const found = MOCK_CARS.find((c) => c.id === id) || null;
      resolve(found);
    }, 100);
  });
}
