import { notFound } from "next/navigation";
import { getCars, getCarById } from "@/features/cars/services/carService";
import { CarDetailView } from "@/features/cars/components/CarDetailView";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateStaticParams() {
  const cars = await getCars();
  return cars.map((c) => ({
    id: c.id,
  }));
}

export default async function CarDetailPage({ params }: PageProps) {
  const { id } = await params;
  const car = await getCarById(id);

  if (!car) {
    notFound();
  }

  const allCars = await getCars();
  const relatedCars = allCars.filter((c) => c.id !== car.id);

  return <CarDetailView car={car} relatedCars={relatedCars} />;
}
