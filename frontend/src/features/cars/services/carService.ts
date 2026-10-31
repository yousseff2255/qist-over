import { CarListing } from "@/types";
import { MOCK_CARS } from "@/mocks/cars";
import { CarFilters, SortOption } from "@/features/listings/types/filter.types";

export async function getCars(): Promise<CarListing[]> {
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

export async function searchCars(
  filters: CarFilters = {},
  sort: SortOption = "newest"
): Promise<CarListing[]> {
  return new Promise((resolve) => {
    setTimeout(() => {
      let results = [...MOCK_CARS];

      // Query filter (brand, model, title)
      if (filters.query && filters.query.trim() !== "") {
        const q = filters.query.trim().toLowerCase();
        results = results.filter(
          (car) =>
            car.title.ar.toLowerCase().includes(q) ||
            car.title.en.toLowerCase().includes(q) ||
            car.brand.toLowerCase().includes(q) ||
            car.model.toLowerCase().includes(q) ||
            car.city.ar.toLowerCase().includes(q) ||
            car.city.en.toLowerCase().includes(q)
        );
      }

      // Brand filter
      if (filters.brand && filters.brand !== "all") {
        results = results.filter(
          (car) => car.brand.toLowerCase() === filters.brand?.toLowerCase()
        );
      }

      // City filter
      if (filters.city && filters.city !== "all") {
        results = results.filter(
          (car) =>
            car.city.ar.toLowerCase().includes(filters.city!.toLowerCase()) ||
            car.city.en.toLowerCase().includes(filters.city!.toLowerCase())
        );
      }

      // Transmission filter
      if (filters.transmission && filters.transmission !== "all") {
        results = results.filter(
          (car) => car.transmission === filters.transmission
        );
      }

      // Verified only
      if (filters.verifiedOnly) {
        results = results.filter((car) => car.financing.isVerified);
      }

      // Year range
      if (filters.minYear) {
        results = results.filter((car) => car.year >= filters.minYear!);
      }
      if (filters.maxYear) {
        results = results.filter((car) => car.year <= filters.maxYear!);
      }

      // Equity range (الأوفر)
      if (filters.minEquity !== undefined) {
        results = results.filter(
          (car) => car.financing.sellerCompensation >= filters.minEquity!
        );
      }
      if (filters.maxEquity !== undefined) {
        results = results.filter(
          (car) => car.financing.sellerCompensation <= filters.maxEquity!
        );
      }

      // Monthly installment range
      if (filters.minInstallment !== undefined) {
        results = results.filter(
          (car) => car.financing.monthlyInstallment >= filters.minInstallment!
        );
      }
      if (filters.maxInstallment !== undefined) {
        results = results.filter(
          (car) => car.financing.monthlyInstallment <= filters.maxInstallment!
        );
      }

      // Remaining installments
      if (filters.maxRemainingMonths !== undefined) {
        results = results.filter(
          (car) =>
            car.financing.remainingInstallments <= filters.maxRemainingMonths!
        );
      }

      // Sorting
      results.sort((a, b) => {
        switch (sort) {
          case "installment_asc":
            return (
              a.financing.monthlyInstallment - b.financing.monthlyInstallment
            );
          case "installment_desc":
            return (
              b.financing.monthlyInstallment - a.financing.monthlyInstallment
            );
          case "equity_asc":
            return (
              a.financing.sellerCompensation - b.financing.sellerCompensation
            );
          case "equity_desc":
            return (
              b.financing.sellerCompensation - a.financing.sellerCompensation
            );
          case "remaining_asc":
            return (
              a.financing.remainingInstallments -
              b.financing.remainingInstallments
            );
          case "newest":
          default:
            return b.year - a.year;
        }
      });

      resolve(results);
    }, 150);
  });
}
