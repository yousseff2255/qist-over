import { notFound } from "next/navigation";
import { getCars, getCarById } from "@/features/cars/services/carService";
import { CarDetailView } from "@/features/cars/components/CarDetailView";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ id: string }>;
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
