import EventEmitter from "events";
import {
  UserEventName,
  UserEventPayloads,
  BuiltInEventName,
  BuiltInEventPayloads,
} from "../types/userEvents";

class TypedEventEmitter extends EventEmitter {
  emit<T extends UserEventName>(
    event: T,
    payload: UserEventPayloads[T]
  ): boolean {
    return super.emit(event, payload);
  }

  on<T extends UserEventName>(
    event: T,
    listener: (payload: UserEventPayloads[T]) => void
  ): this {
    return super.on(event, listener as (payload: any) => void);
  }

  once<T extends UserEventName>(
    event: T,
    listener: (payload: UserEventPayloads[T]) => void
  ): this {
    return super.once(event, listener as (payload: any) => void);
  }

  off<T extends UserEventName>(
    event: T,
    listener: (payload: UserEventPayloads[T]) => void
  ): this {
    return super.off(event, listener as (payload: any) => void);
  }

  // Method for built-in events that bypasses type checking
  onBuiltIn<T extends BuiltInEventName>(
    event: T,
    listener: (...args: any[]) => void
  ): this {
    return super.on(event, listener);
  }

  onceBuiltIn<T extends BuiltInEventName>(
    event: T,
    listener: (...args: any[]) => void
  ): this {
    return super.once(event, listener);
  }
}

const userEvents = new TypedEventEmitter();
userEvents.setMaxListeners(20);

export { userEvents, TypedEventEmitter };
