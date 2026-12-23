import { PipeTransform } from '@nestjs/common';
import { ValidateBy, ValidateIf, ValidationOptions } from 'class-validator';
import { isDay, isMonth } from './clock';
import { notFound } from './errors';
import { isUuid } from './ids';
import { isWorkingDay } from './working-days';

/** For a body field that may be left out. Unlike IsOptional it refuses null, which the database would refuse too. */
export const MayBeLeftOut = (): PropertyDecorator => ValidateIf((_object, value) => value !== undefined);

/** A calendar date written as YYYY-MM-DD. */
export const IsDay = (options?: ValidationOptions): PropertyDecorator =>
  ValidateBy({ name: 'isDay', validator: { validate: isDay } }, options);

/** A day from Sunday to Thursday. Use it with IsDay, which answers for a value that is no date at all. */
export const IsWorkingDay = (options?: ValidationOptions): PropertyDecorator =>
  ValidateBy(
    { name: 'isWorkingDay', validator: { validate: (value) => !isDay(value) || isWorkingDay(value) } },
    options,
  );

/** A month written as YYYY-MM. */
export const IsMonth = (options?: ValidationOptions): PropertyDecorator =>
  ValidateBy({ name: 'isMonth', validator: { validate: isMonth } }, options);

/** A path id that is not a UUID cannot exist, so it answers 404 like any unknown id. */
export class ParseIdPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!isUuid(value)) throw notFound();
    return value.toLowerCase();
  }
}
